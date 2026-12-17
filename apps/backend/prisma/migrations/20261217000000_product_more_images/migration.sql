-- Extra dish photos (JSON list of links). Additive: existing rows are untouched.
ALTER TABLE "Product" ADD COLUMN "moreImages" TEXT;
