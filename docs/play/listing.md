# Outfita 1.9 Google Play listing

Use this English draft for the Android release candidate. Confirm the final build and publisher details before submitting anything in Play Console.

## Store metadata

| Field               | Proposed value                          |
| ------------------- | --------------------------------------- |
| Package             | `com.outfita`                           |
| Version name / code | 1.9 / 4                                 |
| Default language    | English (United States), `en-US`        |
| Type and category   | App, Lifestyle                          |
| Price               | Free, subject to publisher confirmation |
| Support website     | https://dm94.github.io/outfita/         |
| Support email       | support@deeme.dev                       |
| Privacy policy      | https://dm94.github.io/outfita/privacy/ |

## English copy

Paste only the text inside each block. Counts include spaces and single LF line breaks, excluding the final newline. The [listing limits](https://support.google.com/googleplay/android-developer/answer/9859152) and [release notes limit](https://support.google.com/googleplay/android-developer/answer/9859348) apply separately.

### App name (26 of 30)

```text
Outfita - Wardrobe Planner
```

### Short description (73 of 80)

```text
Organize your clothes, plan outfits for the week and track what you wear.
```

### Full description (1304 of 4000)

```text
Start with a favorite shirt. Add a photo, choose its color and pair it with jeans and sneakers. Save the outfit for tomorrow or plan a whole week in advance.

Build your wardrobe
Choose photos from your device. Add categories, colors, style tags and warmth levels to describe each item. Mark items as unavailable while they are in the laundry to keep them out of suggestions.

Plan around the weather
Set your own cold and hot thresholds. For local temperatures and a seven-day forecast, use your device location or enter coordinates for a place you choose. Leave them blank to use the default temperature instead.

See what you actually wear
Log an outfit when you wear it. Check your history, rediscover items you rarely use and see how much each wear costs when you enter a purchase price.

Keep your wardrobe on your device
No Outfita account is needed. You can organize clothes and plan outfits offline. Export a JSON backup to move your wardrobe and photos to another device.

Optional online features
If you enable weather, Outfita sends the coordinates you enter or take from your device location to Open-Meteo for updates. If you connect a compatible AI provider with your own API key, you can send it a photo for item details or request outfit ideas using item names, categories, warmth levels and the current temperature. Your provider may charge for use.
```

### Release notes (194 of 500)

```text
Outfita 1.9 targets Android 16 and uses the system photo picker to add clothes without requesting camera access. You can organize your wardrobe, plan outfits for the week and track wear history.
```

If the Play build excludes AI, end the full description after “to Open-Meteo for updates.” The resulting description is 1069 characters. Remove any AI controls from the store screenshots and verify the corresponding network calls are unavailable before omitting them from disclosures.

## Listing review

- [ ] Verify the [store graphics](https://support.google.com/googleplay/android-developer/answer/9866151) in Play Console. Supply a 512 × 512 icon, a 1024 × 500 feature graphic and two to eight phone screenshots. Include 9:16 portrait or 16:9 landscape screenshots. Use sample data and check each image against the final UI.
- [ ] Confirm the support mailbox works. Open the privacy policy without signing in from both Settings and a browser. Check the developer identity, contact, data types, purposes, recipients, security, retention and deletion procedures against the [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311).
- [ ] Complete the ads, target audience, content rating and other applicable declarations using the exact Play build. Confirm distribution countries and pricing before publishing.
- [ ] In App access, explain that the wardrobe requires no account. A reviewer can add two photos, save an outfit, plan it for a day, log a wear and open wear statistics in Settings. If AI is enabled, provide [review access](https://support.google.com/googleplay/android-developer/answer/15748846) privately in Play Console with reusable, restricted demo credentials. Never commit keys or expose them in listing text.
- [ ] If AI is enabled, review the [AI-generated content policy](https://support.google.com/googleplay/android-developer/answer/13985936). Test safeguards and the in-app reporting flow for offensive output. Verify the developer receives reports without requiring the user to leave the app. Resolve any gaps or exclude those features before submission.

## Data safety worksheet

Use this inventory to complete the [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469). It is not a declaration of compliance. Check every active Play version, the final dependencies and actual requests. Users can use the wardrobe without configuring weather or AI.

| Feature                           | What leaves the device                                                                                                                                                                                                      | Proposed review in Play Console                                                                                                                          |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wardrobe and wear history         | Local storage alone sends nothing.                                                                                                                                                                                          | Exclude strictly local processing. Evaluate exports and optional requests separately.                                                                    |
| Weather                           | Saved latitude and longitude go to Open-Meteo for current conditions and forecasts while configured. The user can enter coordinates or use the device's approximate location on request. Requests can reveal an IP address. | Optional, app functionality. Review Approximate location and coordinate entry under precise location. Review any inferred location or other identifiers. |
| AI photo analysis, if enabled     | Selected photo and API authentication go to the configured provider.                                                                                                                                                        | Optional, app functionality. Review Photos, account identifiers and provider processing.                                                                 |
| AI outfit suggestions, if enabled | Eligible garment names, categories, warmth levels, temperature and API authentication go to the configured provider.                                                                                                        | Optional, app functionality. Review Other user-generated content, identifiers and personalization.                                                       |
| Reporting and support             | Inspect the actual report payload and recipient, including any external service.                                                                                                                                            | Check free text, generated output, contact information and identifiers. Document moderation and retention.                                               |
| Backup and restore                | Users select a file destination. A storage provider may sync that file, which can include photos.                                                                                                                           | Evaluate the user-directed transfer, explain the unencrypted export and test deletion separately from external copies.                                   |

- [ ] Check collection and sharing independently for each data type. A deliberate transfer or service-provider agreement can affect sharing classification. Confirm the criteria before claiming an exception. Optional features still require review.
- [ ] Review the [Open-Meteo terms](https://open-meteo.com/en/terms) and confirm eligibility for the selected API plan. The free service may retain coordinates in troubleshooting logs for up to 90 days. Do not mark that processing as ephemeral. Verify weather attribution and the terms of each additional provider.
- [ ] Verify encryption in transit across all supported endpoints, redirects and SDK traffic before selecting that declaration. Check data retention with each recipient. An API key protected on the device still goes to its configured provider for authentication.
- [ ] Test removal of saved coordinates and credentials, local wardrobe deletion and the effect on backups. Make clear which external copies and provider logs remain. Reconcile all answers with the final privacy policy before rollout.
