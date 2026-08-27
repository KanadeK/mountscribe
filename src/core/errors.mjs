export class MountScribeError extends Error {
  constructor(code, message) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class GeometryError extends MountScribeError {}
