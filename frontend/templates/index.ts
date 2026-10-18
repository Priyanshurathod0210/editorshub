import * as timecode from "./timecode";
import * as contactSheet from "./contact-sheet";
import * as broadcast from "./broadcast";
import * as keyframe from "./keyframe";
import type { TemplateModule } from "./types";

export const TEMPLATE_MODULES: Record<string, TemplateModule> = {
  timecode,
  "contact-sheet": contactSheet,
  broadcast,
  keyframe,
};

export function templateModule(key: string): TemplateModule {
  return TEMPLATE_MODULES[key] ?? timecode;
}
