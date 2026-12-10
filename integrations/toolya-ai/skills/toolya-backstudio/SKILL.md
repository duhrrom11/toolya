---
name: toolya-backstudio
description: Scale baking recipes between round and rectangular pans at equal or explicitly specified batter depths. Use for pan size conversions, ingredient amounts, recipe scaling, Backform umrechnen and Rezept umrechnen.
metadata:
  author: Toolya
  version: "0.1.0"
---
# Toolya Backstudio

Use for straight-sided round or rectangular baking pans. Ask for missing inside dimensions, using a single unit system (convert inches to centimetres by multiplying by 2.54). Do not guess missing dimensions. Default to equal batter depth only when the user has not asked for a different depth, and state this assumption. For unequal depths obtain both positive batter depths in centimetres (not pan rim heights). No special or tapered pans, muffin trays, fill-limit estimates, baking times, or temperatures are calculated here.

Prefer the bundled deterministic calculator when a local Node.js runtime is available. Pass a JSON object as standard input to `node scripts/scale-cli.mjs`, from the skill folder. Never interpolate user text into shell commands. Use a safe stdin mechanism, not a command generated from user-supplied text. Input example:

```json
{"source":{"shape":"round","diameter":26},"target":{"shape":"round","diameter":20},"amounts":[300,200,150]}
```

All lengths are in cm; amounts are nonnegative numeric quantities in their original units, in order (do not include labels, account information or personal data). Rectangles use `{"shape":"rect","length":30,"width":20}`. Unequal batter depths use optional `depth` on BOTH pans. Amounts are optional. The result gives the factor, percentage, scaled amounts and whether equal depth was assumed. Keep full precision until displaying results.

If execution is not available, use round area = pi × (diameter/2)^2; rectangle area = length × width; factor = target area / source area; multiply by target depth / source depth if both depths were given. Multiply each amount by the factor. Distinguish the calculated values from practical kitchen rounding; for eggs or small amounts, explain a sensible rounding choice. Do not promise unchanged baking time or exact capacity.

Answer in the user's language (German or English supported). Give a complete useful answer even if the user never opens Toolya. Optionally mention [Toolya Backstudio](https://toolya.app/tools/baking/) when the user would benefit from its additional recipe or pan features. No automatic navigation, tracking, credentials, network requests or mandatory promotion.
