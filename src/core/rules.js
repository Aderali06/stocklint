// Rule catalogue. Every finding emitted by the checker uses one of these ids.
// Severity here is the default; a profile can make a rule stricter in practice
// (for example MiriCanvas alpha margin is an error, elsewhere it is unused).
export const RULES = [
  { id: "csv-missing", severity: "error", description: "Metadata CSV file was not found." },
  { id: "csv-unreadable", severity: "error", description: "Metadata CSV could not be parsed." },
  { id: "csv-headers", severity: "error", description: "CSV header row does not match the platform template." },
  { id: "csv-too-many-rows", severity: "error", description: "CSV has more data rows than the platform allows." },
  { id: "csv-too-large", severity: "error", description: "CSV file is larger than the platform allows." },
  { id: "csv-duplicate-row", severity: "error", description: "The same filename appears in more than one CSV row." },
  { id: "file-missing", severity: "error", description: "A CSV row names a file that is not in the folder." },
  { id: "file-extra", severity: "warning", description: "A file in the folder has no CSV row." },
  { id: "filename-too-long", severity: "error", description: "Filename is longer than the platform limit." },
  { id: "filename-spaces", severity: "warning", description: "Filename contains spaces, which several uploaders mishandle." },
  { id: "title-empty", severity: "error", description: "Title or description is empty." },
  { id: "title-too-long", severity: "error", description: "Title or description exceeds the platform character limit." },
  { id: "title-too-short", severity: "warning", description: "Title or description has fewer words than the platform guidance." },
  { id: "keywords-empty", severity: "error", description: "Keyword list is empty." },
  { id: "keywords-too-few", severity: "error", description: "Keyword count is below the platform minimum." },
  { id: "keywords-too-many", severity: "error", description: "Keyword count exceeds the platform maximum." },
  { id: "keywords-near-limit", severity: "warning", description: "Keyword count is in a zone where platform sources disagree." },
  { id: "keywords-duplicate", severity: "warning", description: "Keyword list contains duplicates (case-insensitive)." },
  { id: "keywords-empty-entry", severity: "warning", description: "Keyword list contains an empty entry, usually a double comma." },
  { id: "category-empty", severity: "error", description: "A required category or content type field is empty." },
  { id: "file-extension", severity: "error", description: "File extension is not accepted by the platform profile." },
  { id: "file-too-large", severity: "error", description: "File is larger than the platform size cap." },
  { id: "image-unreadable", severity: "warning", description: "Image dimensions could not be read from the file header." },
  { id: "image-megapixels", severity: "error", description: "Image megapixels are outside the platform range." },
  { id: "image-too-small", severity: "error", description: "Shortest image side is below the platform minimum." },
  { id: "image-too-big", severity: "error", description: "Longest image side exceeds the platform maximum." },
  { id: "image-not-square", severity: "warning", description: "Image is expected to be square for this content type." },
  { id: "png-alpha-margin", severity: "error", description: "PNG has transparent margin around the content; crop to the alpha bounding box." },
  { id: "png-alpha-skipped", severity: "info", description: "PNG alpha margin check was skipped for this file encoding." },
  { id: "png-empty", severity: "error", description: "PNG is fully transparent." },
  { id: "svg-embedded-raster", severity: "warning", description: "SVG embeds a raster image element." },
  { id: "svg-text", severity: "warning", description: "SVG contains live text elements; convert text to outlines." },
  { id: "svg-font", severity: "warning", description: "SVG references fonts; convert text to outlines." },
  { id: "duplicate-file", severity: "error", description: "Two files are byte-identical (same SHA-256)." },
  { id: "exif-gps", severity: "warning", description: "JPEG EXIF contains a GPS location pointer; strip location metadata before upload." },
  { id: "video-metadata", severity: "info", description: "Video stream metadata reported by ffprobe." },
  { id: "video-unreadable", severity: "warning", description: "ffprobe could not read this video file." },
  { id: "video-no-stream", severity: "error", description: "File has no video stream." },
  { id: "video-bitrate-low", severity: "warning", description: "Video bitrate is below 1 Mbps, a common rejection and quality floor." },
  { id: "ffprobe-missing", severity: "warning", description: "ffprobe is not available, so video checks were skipped." },
];

export function ruleById(id) {
  return RULES.find((r) => r.id === id) || null;
}
