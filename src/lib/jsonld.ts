/** JSON for a <script type="application/ld+json"> tag. Escapes "<" so text like "</script>" in a book description can't end the tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
