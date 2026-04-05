import { BackendRewriteRequest, BackendRewriteResponse } from "../types";

export interface NextEditBackend {
  start(): Promise<void>;
  stop(): Promise<void>;
  isRunning(): boolean;
  rewriteWindow(request: BackendRewriteRequest): Promise<BackendRewriteResponse>;
}
