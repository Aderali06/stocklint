# Rules

Every finding has a rule id, severity, file, message, measured value, and fix hint. Severity below is the default; a platform profile can make a rule stricter in practice.

| Rule | Severity | Meaning |
| --- | --- | --- |
| `csv-missing` | error | Metadata CSV file was not found. |
| `csv-unreadable` | error | Metadata CSV could not be parsed. |
| `csv-headers` | error | CSV header row does not match the platform template. |
| `csv-too-many-rows` | error | CSV has more data rows than the platform allows. |
| `csv-too-large` | error | CSV file is larger than the platform allows. |
| `csv-duplicate-row` | error | The same filename appears in more than one CSV row. |
| `file-missing` | error | A CSV row names a file that is not in the folder. |
| `file-extra` | warning | A file in the folder has no CSV row. |
| `filename-too-long` | error | Filename is longer than the platform limit. |
| `filename-spaces` | warning | Filename contains spaces, which several uploaders mishandle. |
| `title-empty` | error | Title or description is empty. |
| `title-too-long` | error | Title or description exceeds the platform character limit. |
| `title-too-short` | warning | Title or description has fewer words than the platform guidance. |
| `title-keyword-list` | warning | At least three comma-separated entries in the title or description are single words, and they make up more than half of its nonempty entries. |
| `keywords-empty` | error | Keyword list is empty. |
| `keywords-too-few` | error | Keyword count is below the platform minimum. |
| `keywords-too-many` | error | Keyword count exceeds the platform maximum. |
| `keywords-near-limit` | warning | Keyword count is in a zone where platform sources disagree. |
| `keywords-duplicate` | warning | Keyword list contains duplicates (case-insensitive). |
| `keywords-empty-entry` | warning | Keyword list contains an empty entry, usually a double comma. |
| `keywords-stem-duplicate` | warning | Two keywords share a word stem after a plural, `-ing` or `-ed` is stripped, such as `sunset` and `sunsets`. Words that only start alike, such as `sun` and `sunset`, do not fire. |
| `category-empty` | error | A required category or content type field is empty. |
| `category-unknown` | warning | Category id is not in the platform's published category list. |
| `file-extension` | error | File extension is not accepted by the platform profile. |
| `file-too-large` | error | File is larger than the platform size cap. |
| `image-unreadable` | warning | Image dimensions could not be read from the file header. |
| `image-megapixels` | error | Image megapixels are outside the platform range. |
| `image-too-small` | error | Shortest image side is below the platform minimum. |
| `image-too-big` | error | Longest image side exceeds the platform maximum. |
| `image-not-square` | warning | Image is expected to be square for this content type. |
| `png-alpha-margin` | error | PNG has transparent margin around the content; crop to the alpha bounding box. |
| `png-alpha-skipped` | info | PNG alpha margin check was skipped for this file encoding. |
| `png-empty` | error | PNG is fully transparent. |
| `svg-embedded-raster` | warning | SVG embeds a raster image element. |
| `svg-text` | warning | SVG contains live text elements; convert text to outlines. |
| `svg-font` | warning | SVG references fonts; convert text to outlines. |
| `duplicate-file` | error | Two files are byte-identical (same SHA-256). |
| `exif-gps` | warning | JPEG EXIF contains a GPS location pointer; strip location metadata before upload. |
| `video-metadata` | info | Video stream metadata reported by ffprobe. |
| `video-unreadable` | warning | ffprobe could not read this video file. |
| `video-no-stream` | error | File has no video stream. |
| `video-bitrate-low` | warning | Video bitrate is below 1 Mbps, a common rejection and quality floor. |
| `video-too-short` | warning | Clip is shorter than the profile's verified minimum duration (`files.video.minSeconds`). |
| `video-too-long` | warning | Clip is longer than the profile's verified maximum duration (`files.video.maxSeconds`). |
| `ffprobe-missing` | warning | ffprobe is not available, so video checks were skipped. |

Run `stocklint rules --platform <id>` to see a profile with its limits, notes, and sources.

