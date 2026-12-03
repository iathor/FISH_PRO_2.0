const path = require("path");
const webpack = require("/usr/share/nodejs/webpack");
module.exports = (env) => {
  const plugins = [];
  if (env.noAdmin) {
    plugins.push(new webpack.NormalModuleReplacementPlugin(/admin\.module\.js/, path.resolve("js/modules/admin/admin.stub.js")));
  }
  if (env.noDesktopShell) {
    plugins.push(new webpack.NormalModuleReplacementPlugin(/shell\.desktop\.js/, path.resolve("js/shells/shell.mobile.js")));
  }
  return {
    mode: "production",
    entry: env.entry,
    output: { path: path.resolve(env.outDir), filename: env.outFile },
    plugins
  };
};
