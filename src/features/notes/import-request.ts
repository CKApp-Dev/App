// The PDF picked in 筆記, handed to /note-import. Not a route parameter, as a
// content: URI does not survive being encoded into a path.
import type { File } from 'expo-file-system';

export interface ImportRequest {
  file: File;
  subject: string;
}

let request: ImportRequest | null = null;

export function requestImport(next: ImportRequest) {
  request = next;
}

export function importRequest(): ImportRequest | null {
  return request;
}
