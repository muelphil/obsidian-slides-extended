/** The output of a command, for the terminal. */
export function print(text: string): void {
    process.stdout.write(`${text}\n`);
}
