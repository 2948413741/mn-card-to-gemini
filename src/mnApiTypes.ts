export interface UiStatePayload {
  bridgeApiVersion?: string;
  available?: boolean;
  state?: {
    topicid?: string;
    focusnoteid?: string;
    mapsellst?: unknown[];
    bookmd5?: string;
  };
}

export interface ContextPayload {
  available?: boolean;
  reason?: string;
  studySet?: {
    topicid?: string;
    title?: string;
  };
  focusedNote?: unknown;
  selectedNotes?: unknown[];
}

export interface BatchGetPart {
  index?: number;
  contentId?: string;
  contentPath?: string;
  kind?: string;
  mimeType?: string;
  ocrText?: string;
  text?: string;
  excerpt?: boolean;
  renderable?: boolean;
  collapsed?: boolean;
}

export interface BatchGetText {
  index?: number;
  text?: string;
  excerpt?: boolean;
  kind?: string;
  collapsed?: boolean;
}

export interface BatchGetComment {
  index?: number;
  type?: string;
  text?: string;
  field?: string;
  fieldLabel?: string;
  collapsed?: boolean;
}

export interface BatchGetItem {
  noteid?: string;
  found?: boolean;
  topicid?: string;
  title?: string;
  preview?: string;
  hasInk?: boolean;
  texts?: BatchGetText[];
  parts?: BatchGetPart[];
  comments?: BatchGetComment[];
  hashtags?: string[];
  sourceAnchor?: {
    hasExcerpt?: boolean;
    page?: number | null;
  };
}

export interface BatchGetResponse {
  items?: BatchGetItem[];
}

export interface StudyTreeResponse {
  nodes?: Array<{
    noteid?: string;
    title?: string;
    docPage?: number | null;
  }>;
}

export interface CommentPostResponse {
  noteid?: string;
  index?: number;
  storedType?: string;
  storedText?: string;
  format?: string;
}

export interface CapabilitiesResponse {
  bridgeApiVersion?: string;
  routes?: Array<{ method?: string; path?: string } | string>;
}
