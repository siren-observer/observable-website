// The one place the product's public name lives. "Siren" is a codename; change
// it here (or set PRODUCT_NAME at build time) and every page, title, llms.txt
// and 404 follows. The repository name (observability-gitops) is never shown
// as the product name.
export const product = {
  name: process.env.PRODUCT_NAME || 'Siren',
};
