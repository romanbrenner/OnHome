const fs = require("node:fs");
for (let i = 0; i < 30; i++) {
  const name = "element-" + String(i).padStart(2, "0") + ".png";
  fs.copyFileSync("frames/" + name, "public/" + name);
}
