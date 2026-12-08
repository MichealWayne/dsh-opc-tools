/** The market manages plugins on behalf of this Toolbox bundle. */
export const TOOLBOX_PACKAGE = '@dsh-local/dsh-opc-tools';
export const TOOLBOX_ENTRY = 'local-opc-tools';
export const TOOLBOX_NAMES = [TOOLBOX_PACKAGE, TOOLBOX_ENTRY] as const;

export function isToolbox(name: string): boolean {
  return name === TOOLBOX_PACKAGE || name === TOOLBOX_ENTRY;
}
