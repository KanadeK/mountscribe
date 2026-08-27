export class MountScribeError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = new.target.name;
    this.code = code;
  }
}

export class GeometryError extends MountScribeError {}

export class ProjectError extends MountScribeError {}

export class FileSystemError extends MountScribeError {}
