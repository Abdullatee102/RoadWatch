export interface ApiHealthResponse {
  status: "ok";
  service: string;
  environment: string;
  timestamp: string;
}
