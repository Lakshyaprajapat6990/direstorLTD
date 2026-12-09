import { tx } from "@/lib/text/t";
// Browser camera access for the profile picture. Pure helpers so the wording and the decision logic can be unit tested.

export type CameraProblem = "unsupported" | "insecure" | "denied" | "none" | "busy" | "other";

// Why the camera cannot be started, from what the browser reports (nothing here starts the camera).
export function cameraSupport(env: { isSecureContext?: boolean; hasMediaDevices: boolean }): CameraProblem | null {
  if (env.isSecureContext === false) return "insecure";
  if (!env.hasMediaDevices) return "unsupported";
  return null;
}

export function classifyCameraError(err: unknown): CameraProblem {
  const name = typeof err === "object" && err !== null && "name" in err ? String((err as { name: unknown }).name) : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") return "none";
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") return "busy";
  return "other";
}

export const CAMERA_MESSAGES: Record<CameraProblem, string> = {
  get insecure() { return tx("app.settings.camera.the-camera-only-works-on-a", "The camera only works on a secure (HTTPS) connection. Use “Upload / choose from gallery” instead."); },
  get unsupported() { return tx("app.settings.camera.this-browser-cannot-open-a-camera", "This browser cannot open a camera from a web page. Use “Upload / choose from gallery” instead."); },
  get denied() { return tx("app.settings.camera.camera-access-was-blocked-allow-the", "Camera access was blocked. Allow the camera for this site in your browser settings and try again, or use “Upload / choose from gallery”."); },
  get none() { return tx("app.settings.camera.no-camera-was-found-on-this", "No camera was found on this device. Use “Upload / choose from gallery” instead."); },
  get busy() { return tx("app.settings.camera.the-camera-is-in-use-by", "The camera is in use by another app or could not be started. Close the other app and try again, or use “Upload / choose from gallery”."); },
  get other() { return tx("app.settings.camera.the-camera-could-not-be-started", "The camera could not be started. Try again, or use “Upload / choose from gallery”."); },
};
