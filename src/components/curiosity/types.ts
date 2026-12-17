import type { AtlasMatch } from "@/domain/curiosity/atlasMatch";

/** What the browser needs of one Atlas record: nothing Atlas owns beyond what is shown. */
export interface AtlasCard {
  readonly id: string;
  readonly title: string;
  readonly tag?: string;
  readonly area?: string;
  readonly picture?: string;
  readonly evidence: string;
  readonly in: AtlasMatch["in"];
}

export interface IdeaCard {
  readonly id: string;
  readonly total: number;
  readonly atlas: readonly AtlasCard[];
}
