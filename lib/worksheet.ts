import type english from "@/content/ui/en.json";
import type languages from "./languages.json";

export type Copy = typeof english;
export type Language = keyof typeof languages;
