import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const legacyRgbPlugin = () => ({
  postcssPlugin: 'legacy-rgb-functional-notation',
  Declaration(decl) {
    if (!decl.value || !decl.value.includes('rgb(')) return;
    decl.value = decl.value.replace(
      /rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*(var\([^)]+\)|[^)]+)\)/g,
      (_, r, g, b, alpha) => `rgba(${r}, ${g}, ${b}, ${alpha.trim()})`
    );
  },
});
legacyRgbPlugin.postcss = true;

export default {
  plugins: [tailwindcss(), autoprefixer(), legacyRgbPlugin()],
};
