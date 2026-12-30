// Daftarkan berkas kelompok add-on di sini. Satu berkas boleh berisi banyak add-on.
import boboiboy from "./addons/boboiboy.js";
import ultraman from "./addons/ultraman.js";
import kamenrider from "./addons/kamenrider.js";

export default [
  ...boboiboy,
  ...ultraman,
  ...kamenrider,
];
