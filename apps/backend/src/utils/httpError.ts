// An error the global handler shows to the caller, as long as the status is below 500.
export const fail = (statusCode: number, message: string) => Object.assign(new Error(message), { statusCode });
