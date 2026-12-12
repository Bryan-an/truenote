// Marks a string of Tailwind classes that is written outside a JSX `className`, so that Oxlint
// checks the classes and Prettier sorts them. It returns the string unchanged.
export const tw = (strings: TemplateStringsArray): string =>
  String.raw({ raw: strings });
