# Quickstart: validating core components

1. `npm run test:coverage`: passes. The class-namespace test covers every registered
   component.
2. `npm run build:demo -- --force`: the demo renders as before. With `theme | senda` there
   is no visible regression after the class migration.
3. A fixture page with one of each new component builds without warnings. Check the markup
   against `contracts/components.md`.
4. In Chrome:
   - the carousel works with the keyboard and with the pause button;
   - under reduced motion it does not rotate;
   - tabs work with the arrow keys;
   - with scripts disabled, everything is visible.
5. Senda: after the content rebuild, compare home, an article and adventures with the
   reference at 375, 900 and 1400px. Zero warnings.
