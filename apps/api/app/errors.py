class GameError(Exception):
    """A rule was broken. `code` is stable for clients; `message` is shown to players."""

    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code, self.message, self.status = code, message, status
