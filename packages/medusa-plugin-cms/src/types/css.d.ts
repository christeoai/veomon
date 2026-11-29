// Admin extensions import stylesheets for the bundle they ship; a stylesheet has
// no types, so the module only needs to exist for the side-effect import to
// typecheck.
declare module "*.css"
