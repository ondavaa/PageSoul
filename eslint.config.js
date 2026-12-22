const expo = require("eslint-config-expo/flat");
module.exports = [...expo,{ignores:["dist/**","supabase/functions/**","node_modules/**","artifacts/**"]}];
