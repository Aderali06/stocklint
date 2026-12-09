# Good first issues

Scoped starter tasks for new contributors. Each one should land with a test.
Comment on the issue before starting so two people do not duplicate work.

## Profile and data tasks (no engine code)

1. **Verify Shutterstock file size and image dimension limits** from an
   official Shutterstock page, fill the null fields in
   `profiles/shutterstock.json`, and cite the source with a verification date.
2. **Verify Vecteezy file size and dimension limits** the same way for
   `profiles/vecteezy.json`, and settle the keyword maximum disagreement
   noted in the profile.
3. **Add a Freepik profile** in `profiles/freepik.json` with CSV headers,
   limits, sources, and one test.
4. **Add a Dreamstime profile** the same way.
5. **Adobe category list**: record the published category ids in the Adobe
   profile and warn on values outside the list.
6. **Translate one docs page** or improve `README.id.md` wording.

## Small code tasks

7. **Keyword stem duplicates**: warn when keywords repeat a word stem, for
   example `sunset` and `sunsets`, with tests.
8. **Title keyword-list warning**: warn when a title is mostly comma-separated
   single words instead of a sentence.
9. **PNG palette support** in the alpha margin decoder (colour type 3 with
   tRNS), with a generated fixture.
10. **16-bit PNG support** in the alpha margin decoder, with a fixture.
11. **HTML report format**: `--format html` writing a single self-contained
    report file from the same findings.
12. **Watch mode**: re-run checks when files in the batch folder change.
13. **EPS header check**: read the bounding box from EPS files and report
    dimensions like other images.
14. **Video duration guidance**: warn when a clip is shorter or longer than
    the profile range once official limits are verified.

## Fixture tasks

15. Add a MiriCanvas valid example batch under `examples/` with a cropped PNG
    icon and matching CSV.
16. Add a Vecteezy example batch showing the optional License column.
17. Add a Shutterstock example batch with a video file placeholder and CSV.
