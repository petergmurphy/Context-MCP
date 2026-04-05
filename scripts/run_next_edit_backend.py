#!/usr/bin/env python3
import argparse
import json
import sys
import time
from typing import Any


def eprint(message: str) -> None:
    sys.stderr.write(f"{message}\n")
    sys.stderr.flush()


class BackendRuntime:
    def __init__(self, model_name: str, device: str) -> None:
        self.model_name = model_name
        self.requested_device = device
        self.model = None
        self.tokenizer = None
        self.device = None
        self.torch = None

    def _ensure_loaded(self) -> None:
        if self.model is not None and self.tokenizer is not None:
            return

        try:
            import torch
            from transformers import AutoModelForCausalLM, AutoTokenizer
        except ImportError as exc:
            raise RuntimeError(
                "Missing Python dependencies. Install torch and transformers to run the local backend."
            ) from exc

        self.torch = torch
        self.device = self._resolve_device(torch, self.requested_device)

        eprint(f"Loading model {self.model_name} on device={self.device}")
        self.tokenizer = AutoTokenizer.from_pretrained(self.model_name, trust_remote_code=True)
        self.model = AutoModelForCausalLM.from_pretrained(
            self.model_name,
            torch_dtype="auto",
            trust_remote_code=True,
        )
        self.model.to(self.device)
        self.model.eval()

        if self.tokenizer.pad_token_id is None:
            self.tokenizer.pad_token_id = self.tokenizer.eos_token_id

    def _resolve_device(self, torch: Any, requested_device: str) -> str:
        if requested_device != "auto":
            return requested_device
        if torch.cuda.is_available():
            return "cuda"
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps"
        return "cpu"

    def rewrite_window(self, prompt: str, max_new_tokens: int, stop_strings: list[str]) -> str:
        self._ensure_loaded()
        assert self.model is not None
        assert self.tokenizer is not None
        assert self.torch is not None
        assert self.device is not None

        encoded = self.tokenizer(prompt, return_tensors="pt")
        encoded = {key: value.to(self.device) for key, value in encoded.items()}

        with self.torch.no_grad():
            generated = self.model.generate(
                **encoded,
                max_new_tokens=max_new_tokens,
                do_sample=False,
                pad_token_id=self.tokenizer.pad_token_id,
                eos_token_id=self.tokenizer.eos_token_id,
            )

        new_tokens = generated[0][encoded["input_ids"].shape[-1] :]
        text = self.tokenizer.decode(new_tokens, skip_special_tokens=False)

        for stop_string in stop_strings:
            stop_index = text.find(stop_string)
            if stop_index >= 0:
                text = text[:stop_index]

        return text.rstrip()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    parser.add_argument("--device", default="auto")
    args = parser.parse_args()

    backend = BackendRuntime(args.model, args.device)

    for line in sys.stdin:
        if not line.strip():
            continue

        request_id = "unknown"
        try:
            payload = json.loads(line)
            request_id = str(payload["id"])
            method = payload["method"]
            params = payload["params"]

            if method != "rewrite_window":
                raise ValueError(f"Unsupported method: {method}")

            start_time = time.perf_counter()
            text = backend.rewrite_window(
                prompt=params["prompt"],
                max_new_tokens=int(params.get("max_new_tokens", 128)),
                stop_strings=list(params.get("stop_strings", [])),
            )
            latency_ms = int((time.perf_counter() - start_time) * 1000)
            print(
                json.dumps(
                    {
                        "id": request_id,
                        "result": {
                            "text": text,
                            "raw_text": text,
                            "latency_ms": latency_ms,
                        },
                    }
                ),
                flush=True,
            )
        except Exception as exc:
            print(json.dumps({"id": request_id, "error": str(exc)}), flush=True)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
