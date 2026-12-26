/** The public client went away, so there is nobody left to answer. */
export class ClientDisconnectedError extends Error {
  constructor() {
    super("The client disconnected before the request finished.");
    this.name = "ClientDisconnectedError";
  }
}
