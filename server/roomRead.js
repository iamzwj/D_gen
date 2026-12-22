// Only wrap reads of existing results. Never resubmit a billable generation.
export async function readRoomResult(read, deadline = Infinity) {
  try {
    return await read()
  } catch (error) {
    if (Date.now() >= deadline || !(error.name === 'TimeoutError' ||
      error.status === 502 || error.status === 503 || error.status === 504 ||
      ['ECONNRESET','ETIMEDOUT','UND_ERR_SOCKET'].includes(error.cause?.code))) throw error
    return read()
  }
}
