/**
 * The CK APP logo (the school building with CKAPP over it), trimmed from the
 * splash image to its drawing: 432 × 330 px, drawn at 144 × 110 pt. Shown by
 * TextBlock `brandMark` over the onboarding's first title.
 */
export const LOGO = require('@/assets/images/logo.png') as number;
export const LOGO_SIZE = { width: 144, height: 110 } as const;

/** The box of Row's `image` and of each of its `trailingImages` (A4's shape). */
export const ROW_IMAGE = { width: 48, height: 68 } as const;
export const ROW_TRAILING_IMAGE = { width: 28, height: 40 } as const;
