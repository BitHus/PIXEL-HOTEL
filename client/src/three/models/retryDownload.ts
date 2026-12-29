/** Keep the retry inside the shared file promise. After two failures the next room can start fresh. */
export async function retryDownload<T>(download: () => Promise<T>): Promise<T> {
  try {
    return await download();
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 750));
    return download();
  }
}
