const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");
const config = getDefaultConfig(__dirname);
config.watchFolders.push(path.resolve(__dirname,"../static/js"),path.resolve(__dirname,"../scripts"));
module.exports = config;
