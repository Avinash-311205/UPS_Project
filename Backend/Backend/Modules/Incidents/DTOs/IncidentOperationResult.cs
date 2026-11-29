namespace Backend.Modules.Incidents.DTOs
{
    public class IncidentOperationResult
    {
        public bool Success { get; set; }
        public string? Error { get; set; }
        public bool NotFound { get; set; }
        public bool Conflict { get; set; }
        public bool Forbidden { get; set; }
        public IncidentResponseDTO? Data { get; set; }

        public static IncidentOperationResult Ok(IncidentResponseDTO data) =>
            new() { Success = true, Data = data };

        public static IncidentOperationResult Fail(
            string error,
            bool notFound = false,
            bool conflict = false,
            bool forbidden = false) =>
            new()
            {
                Success = false,
                Error = error,
                NotFound = notFound,
                Conflict = conflict,
                Forbidden = forbidden
            };

        // Deconstruct for existing 4-tuple: (success, error, notFound, data)
        public void Deconstruct(out bool success, out string? error, out bool notFound, out IncidentResponseDTO? data)
        {
            success = Success;
            error = Error;
            notFound = NotFound;
            data = Data;
        }

        // Deconstruct for 5-tuple: (success, error, notFound, conflict, data)
        public void Deconstruct(out bool success, out string? error, out bool notFound, out bool conflict, out IncidentResponseDTO? data)
        {
            success = Success;
            error = Error;
            notFound = NotFound;
            conflict = Conflict;
            data = Data;
        }

        // Deconstruct for 6-tuple: (success, error, notFound, conflict, forbidden, data)
        public void Deconstruct(out bool success, out string? error, out bool notFound, out bool conflict, out bool forbidden, out IncidentResponseDTO? data)
        {
            success = Success;
            error = Error;
            notFound = NotFound;
            conflict = Conflict;
            forbidden = Forbidden;
            data = Data;
        }

        public static implicit operator (bool Success, string? Error, bool NotFound, IncidentResponseDTO? Data)(IncidentOperationResult result) =>
            (result.Success, result.Error, result.NotFound, result.Data);

        public static implicit operator (bool Success, string? Error, bool NotFound, bool Conflict, IncidentResponseDTO? Data)(IncidentOperationResult result) =>
            (result.Success, result.Error, result.NotFound, result.Conflict, result.Data);

        public static implicit operator (bool Success, string? Error, bool NotFound, bool Conflict, bool Forbidden, IncidentResponseDTO? Data)(IncidentOperationResult result) =>
            (result.Success, result.Error, result.NotFound, result.Conflict, result.Forbidden, result.Data);
    }
}
