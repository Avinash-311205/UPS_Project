namespace Backend.Modules.Identity.Constants
{
    public static class Permissions
    {
        // Logistics Systems
        public static class Systems
        {
            public const string View = "systems:view";
            public const string Manage = "systems:manage";
        }

        // System Dependencies
        public static class Dependencies
        {
            public const string View = "dependencies:view";
            public const string Manage = "dependencies:manage";
        }

        // Business Operations
        public static class Operations
        {
            public const string View = "operations:view";
            public const string Manage = "operations:manage";
        }

        // Incidents & Disruptions
        public static class Incidents
        {
            public const string View = "incidents:view";
            public const string Report = "incidents:report";
            public const string Manage = "incidents:manage"; // update metadata (title, severity, type)
            public const string Respond = "incidents:respond"; // status lifecycle transitions
            public const string AddNote = "incidents:add_note"; // forensic / investigation notes
        }

        // Impact Analysis
        public static class ImpactAnalysis
        {
            public const string View = "impact_analysis:view";
        }

        // Dependency Graph Engine
        public static class Graph
        {
            public const string View = "graph:view";
        }

        // IAM Workforce Management
        public static class Iam
        {
            public const string Manage = "iam:manage";
        }
    }
}
