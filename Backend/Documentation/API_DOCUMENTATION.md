# ResilienceX API Documentation

## Scope and counting method

This inventory was checked against every runtime controller under `Backend/Controllers`, their route and HTTP-method attributes, service implementations, repository calls, DTOs, authorization configuration, and the request pipeline in `Backend/Program.cs`. It lists **40 concrete method-and-route combinations**. The two alternate logistics-system routes on Graph and Impact Analysis are counted separately even though each shares an action with another route. `[controller]` in the Authentication route resolves to `Authentication`; URL paths are case-insensitive in ASP.NET Core.

### Inventory totals

| Module | Endpoints |
|---|---:|
| Identity / Authentication | 3 |
| Tenant Management | 0 |
| Systems Management | 5 |
| Dependencies | 5 |
| Graph Engine | 2 |
| Business Operations | 9 |
| Impact Analysis | 2 |
| Incident Management | 8 |
| IAM Management | 5 |
| RBAC / Authorization (role listing) | 1 |
| **Total** | **40** |

| HTTP method | Count |
|---|---:|
| GET | 18 |
| POST | 11 |
| PUT | 5 |
| PATCH | 2 |
| DELETE | 4 |
| **Total** | **40** |

## Response conventions

Controller-created JSON responses use `ResponseDTO<T>` with `Success` (boolean), `Message` (string), and `Data` (the endpoint's result or `null`). The `Response` column identifies the `Data` DTO and the normal success/business-error HTTP statuses. Authentication and authorization middleware can additionally return `401 Unauthorized` or `403 Forbidden` as described below. Because controllers use `[ApiController]`, invalid model state can be rejected automatically with HTTP 400 before an action runs; that framework-generated validation response may not use the `ResponseDTO<T>` envelope. Cancellation tokens are accepted by actions but are infrastructure parameters, not client-supplied API fields.

### Response DTO shapes

The following are the declared response properties; list endpoints return collections of their indicated item type. Nullable properties may be `null`.

| Data type | Declared properties |
|---|---|
| `UserResponseDTO` | `Id`, `Username`, `Email`, `TenantId`, `AccountType`, `Status` |
| `LoginResponseDTO` | `Token`, `Username`, `Email`, `TenantId`, `AccountType`, `Status`, `RoleId`, `RoleCode`, `RoleName` |
| `LogisticsSystemResponseDTO` | `Id`, `TenantId`, `Name`, `SystemType`, `Description`, `BusinessPurpose`, `Criticality`, `Environment`, `LifecycleStatus`, `CreatedAt`, `UpdatedAt` |
| `SystemDependencyResponseDTO` | `Id`, `TenantId`, `DependentSystemId`, `DependentSystem`, `DependencySystemId`, `DependencySystem`, `DependencyType`, `CreatedAt`, `UpdatedAt`; each nested system is `LogisticsSystemResponseDTO` when populated. |
| `DownstreamImpactResponseDTO` | `DisruptedSystem`, `TotalAffectedSystemsCount`, `DirectDependentsCount`, `IndirectDependentsCount`, `DirectDependents`, `IndirectDependents` |
| `AffectedSystemDTO` | `SystemId`, `SystemName`, `SystemType`, `Criticality`, `Environment`, `LifecycleStatus`, `DependencyType`, `Depth`, `DependencyPath`, `DependencyPathIds` |
| `BusinessOperationResponseDTO` | `Id`, `TenantId`, `Name`, `Description`, `LifecycleStatus`, `Criticality`, `AvailabilityRule`, `CreatedAt`, `UpdatedAt`, `SupportingSystemsCount` |
| `SystemBusinessOperationResponseDTO` | `Id`, `TenantId`, `LogisticsSystemId`, `LogisticsSystemName`, `BusinessOperationId`, `BusinessOperationName`, `CreatedAt` |
| `ImpactAnalysisResponseDTO` | `FailedSystem`, `TotalAffectedSystemsCount`, `DirectDependentsCount`, `IndirectDependentsCount`, `DirectDependents`, `IndirectDependents`, `TotalAffectedOperationsCount`, `CriticalOperationsCount`, `HighOperationsCount`, `MediumOperationsCount`, `LowOperationsCount`, `RequiresVerificationOperationsCount`, `AffectedOperations` |
| `AffectedOperationDTO` | `OperationId`, `OperationName`, `OperationCriticality`, `AvailabilityRule`, `AvailabilityStatus`, `AvailabilityReason`, `PotentialImpactSeverity`, `NumericSeverityScore`, `ScoringBreakdown`, `ImpactType`, `ContributingSystemId`, `ContributingSystemName`, `ContributingDependencyType`, `ContributingDependencyPath`, `ContributingDependencyPathIds`, `SeverityReason`, `TotalSupportingSystemsCount`, `AffectedSupportingSystemsCount`, `AffectedSupportingSystemNames` |
| `ImpactScoringBreakdownDTO` | `SystemCriticality`, `SystemCriticalityWeight`, `SystemCriticalityScore`, `DependencyType`, `DependencyTypeWeight`, `DependencyTypeScore`, `OperationCriticality`, `OperationCriticalityWeight`, `OperationCriticalityScore`, `TotalScore` |
| `IncidentResponseDTO` | `Id`, `TenantId`, `FailedSystemId`, `FailedSystemName`, `FailedSystemCriticality`, `Title`, `Description`, `IncidentType`, `Severity`, `Status`, `DetectedAt`, `CreatedAt`, `UpdatedAt`, `ResolvedAt`, `ConcurrencyVersion` |
| `IncidentAuditLogResponseDTO` | `Id`, `TenantId`, `IncidentId`, `ActorUserId`, `ActorEmail`, `ActionType`, `OldStatus`, `NewStatus`, `OldSeverity`, `NewSeverity`, `Notes`, `TimestampUtc` |
| `IamUserResponseDTO` | `Id`, `Username`, `Email`, `TenantId`, `AccountType`, `Status`, `RoleId`, `RoleCode`, `RoleName`, `CreatedAt`, `UpdatedAt` |
| `RoleResponseDTO` | `Id`, `Name`, `NormalizedName`, `RoleCode` (computed from `NormalizedName`), `Description` |
| `bool` | Used as `Data` by deactivation/deletion actions: `true` on success and `false` on their controller-generated failure responses. |
| `object` | Password reset returns `Data: null` on success; controller-generated errors also set `Data: null`. |

## Identity / Authentication

`AuthenticationController` uses `[Route("api/[controller]")]`; its resolved route prefix is `/api/Authentication`. It has no controller- or action-level `[Authorize]` attribute. `AuthService` uses `IUserRepository` and `ITenantRepository`; tenant and user records are persisted through `UserRepository` / `TenantRepository` and `AppDbContext`.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| Register user | POST `/api/Authentication/register` | `AuthenticationController.Register` | `IAuthService` → `IUserRepository`, `ITenantRepository`; creates a tenant and Root user in separate repository saves. | Creates a Root account and its dedicated tenant workspace; the optional workspace name comes from the request. | No `[Authorize]` policy is applied; intended public registration route. | JSON body `RegisterDTO`: `Username`, `Email`, `Password` required; `TenantName` optional. No `TenantId` accepted. | `201` `ResponseDTO<UserResponseDTO>`; `409` if the email already exists; `[ApiController]` validation may return `400`. |
| Password login | POST `/api/Authentication/login` | `AuthenticationController.Login` | `IAuthService` → `IUserRepository`; reads user/role and may provision a missing legacy tenant with a transactional conditional update. | Verifies active user credentials and returns a JWT-backed login response. | No `[Authorize]` policy is applied; intended public login route. | JSON body `LoginDTO`: required `Email` and `Password`. | `200` `ResponseDTO<LoginResponseDTO>`; `401` for invalid credentials; validation may return `400`. |
| Google login | POST `/api/Authentication/google` | `AuthenticationController.GoogleLogin` | `IAuthService` → Google credential validation, `IUserRepository`, and `ITenantRepository`; reads or creates user and tenant records. | Validates a Google credential and signs in or provisions the verified email. | No `[Authorize]` policy is applied; intended public sign-in route. | JSON body `GoogleLoginDTO`: required `Credential`. | `200` `ResponseDTO<LoginResponseDTO>`; `401` when Google sign-in cannot be verified; validation may return `400`. |

## Tenant Management

No tenant-specific controller or direct tenant CRUD HTTP endpoint was found. Tenant creation is a side effect of registration, first-time Google sign-in, and legacy-user onboarding during login; tenant IDs for tenant-scoped module writes are derived from the validated authenticated context, not accepted from those request bodies.

## Systems Management

`LogisticsSystemsController` invokes `ILogisticsSystemService` / `LogisticsSystemService`, which uses `ILogisticsSystemRepository` / `LogisticsSystemRepository` and `ITenantContext`. List and single-record reads are tenant-scoped. Create takes the tenant from authenticated context. Update persists supplied system properties. Delete is a **soft deactivation** (sets lifecycle status to `Inactive`), not a physical row deletion. These writes change data used by graph and impact analysis; no cache invalidation mechanism is present.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| List systems | GET `/api/logistics-systems` | `LogisticsSystemsController.GetAll` | `ILogisticsSystemService` → `ILogisticsSystemRepository`; reads current-tenant systems. | Lists active systems by default, optionally including inactive systems. | Authenticated; `CanViewSystems` (`systems:view`). | Optional query `includeInactive` (boolean, default `false`). | `200` `ResponseDTO<IEnumerable<LogisticsSystemResponseDTO>>`; `401`/`403` on failed authentication/authorization. |
| Get system | GET `/api/logistics-systems/{id:guid}` | `LogisticsSystemsController.GetById` | `ILogisticsSystemService` → `ILogisticsSystemRepository`; tenant-scoped read. | Returns one system belonging to the caller's tenant. | Authenticated; `CanViewSystems` (`systems:view`). | Required route `id` (GUID). | `200` `ResponseDTO<LogisticsSystemResponseDTO>`; `404` if absent or outside tenant; `401`/`403`. |
| Create system | POST `/api/logistics-systems` | `LogisticsSystemsController.Create` | `ILogisticsSystemService` → `ILogisticsSystemRepository`; inserts a system using `TenantContext.TenantId`. | Registers a logistics system in the authenticated tenant. | Authenticated; `CanManageSystems` (`systems:manage`). | JSON body `CreateLogisticsSystemDTO`: required `Name`, `SystemType`, `Criticality`, `Environment`, `LifecycleStatus`; optional `Description`, `BusinessPurpose`. | `201` `ResponseDTO<LogisticsSystemResponseDTO>`; `400` validation/business failure; `401`/`403`. |
| Update system | PUT `/api/logistics-systems/{id:guid}` | `LogisticsSystemsController.Update` | `ILogisticsSystemService` → `ILogisticsSystemRepository`; updates an existing tenant-owned system. | Replaces the system's editable name, type, description, business purpose, criticality, environment, and lifecycle status. | Authenticated; `CanManageSystems` (`systems:manage`). | Required route `id`; JSON body `UpdateLogisticsSystemDTO` (same fields as create; `LifecycleStatus` required). | `200` `ResponseDTO<LogisticsSystemResponseDTO>`; `400` validation/business failure; `404` if absent/outside tenant; `401`/`403`. |
| Deactivate system | DELETE `/api/logistics-systems/{id:guid}` | `LogisticsSystemsController.Delete` | `ILogisticsSystemService` → `ILogisticsSystemRepository`; updates lifecycle status to `Inactive`, preserving the row. | Deactivates a system while retaining historical references. | Authenticated; `CanManageSystems` (`systems:manage`). | Required route `id` (GUID). | `200` `ResponseDTO<bool>` (`Data: true`); `404` if absent/outside tenant; `400` for other service failure; `401`/`403`. |

## Dependencies

`SystemDependenciesController` invokes `ISystemDependencyService` / `SystemDependencyService`; it uses `ISystemDependencyRepository` and, for create validation, `ILogisticsSystemRepository`, plus `ITenantContext`. Create requires two active systems in the authenticated tenant, prohibits self-dependencies and duplicate relationships, and inserts a relationship. Update changes dependency type. Delete physically removes only the relationship. Dependency writes affect graph and impact-analysis results; no cache invalidation mechanism is present.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| List dependencies | GET `/api/system-dependencies` | `SystemDependenciesController.GetAll` | `ISystemDependencyService` → `ISystemDependencyRepository`; reads tenant relationships. | Lists dependency relationships for the authenticated tenant. | Authenticated; `CanViewDependencies` (`dependencies:view`). | No request parameters. | `200` `ResponseDTO<IEnumerable<SystemDependencyResponseDTO>>`; `401`/`403`. |
| Get dependency | GET `/api/system-dependencies/{id:guid}` | `SystemDependenciesController.GetById` | `ISystemDependencyService` → `ISystemDependencyRepository`; tenant-scoped read. | Returns one relationship belonging to the authenticated tenant. | Authenticated; `CanViewDependencies` (`dependencies:view`). | Required route `id` (GUID). | `200` `ResponseDTO<SystemDependencyResponseDTO>`; `404` if absent/outside tenant; `401`/`403`. |
| Create dependency | POST `/api/system-dependencies` | `SystemDependenciesController.Create` | `ISystemDependencyService` → dependency and system repositories; inserts the relationship after tenant and active-system checks. | Creates a directed dependency relationship between two active tenant systems. | Authenticated; `CanManageDependencies` (`dependencies:manage`). | JSON body `CreateSystemDependencyDTO`: required `DependentSystemId`, `DependencySystemId` (GUIDs), `DependencyType`. | `201` `ResponseDTO<SystemDependencyResponseDTO>`; `400` validation/rule failure; `401`/`403`. |
| Update dependency | PUT `/api/system-dependencies/{id:guid}` | `SystemDependenciesController.Update` | `ISystemDependencyService` → `ISystemDependencyRepository`; updates type and timestamp. | Changes the dependency type for an existing tenant relationship. | Authenticated; `CanManageDependencies` (`dependencies:manage`). | Required route `id`; JSON body `UpdateSystemDependencyDTO`: required `DependencyType`. | `200` `ResponseDTO<SystemDependencyResponseDTO>`; `400` validation/business failure; `404` if absent/outside tenant; `401`/`403`. |
| Delete dependency | DELETE `/api/system-dependencies/{id:guid}` | `SystemDependenciesController.Delete` | `ISystemDependencyService` → `ISystemDependencyRepository`; physically deletes the relationship only. | Removes a dependency relationship without deleting either referenced system. | Authenticated; `CanManageDependencies` (`dependencies:manage`). | Required route `id` (GUID). | `200` `ResponseDTO<bool>` (`Data: true`); `404` if absent/outside tenant; `400` for other service failure; `401`/`403`. |

## Graph Engine

`GraphController` invokes `IGraphEngineService` / `GraphEngineService`, which reads the tenant's systems and dependencies through `ILogisticsSystemRepository` and `ISystemDependencyRepository`. It performs an in-memory breadth-first traversal; it does not write database records or publish events. Inactive systems are excluded. Results are data-dependent and would become stale if cached without invalidation, but no cache is registered.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| Downstream impact (graph route) | GET `/api/graph/downstream-impact/{systemId:guid}` | `GraphController.GetDownstreamImpact` | `IGraphEngineService` → system and dependency repositories; read-only traversal. | Finds direct and indirect tenant systems affected by disruption of the specified active system. | Authenticated; `CanViewGraph` (`graph:view`). | Required route `systemId` (GUID). | `200` `ResponseDTO<DownstreamImpactResponseDTO>`; `400` if analysis cannot run; `404` if system is absent/outside tenant; `401`/`403`. |
| Downstream impact (systems alias) | GET `/api/logistics-systems/{systemId:guid}/downstream-impact` | `GraphController.GetDownstreamImpact` | Same action and service/repositories as the graph route; read-only. | Same graph traversal as the canonical route, exposed as a logistics-system route alias. | Authenticated; `CanViewGraph` (`graph:view`). | Required route `systemId` (GUID). | `200` `ResponseDTO<DownstreamImpactResponseDTO>`; `400`, `404`, `401`/`403` as above. |

## Business Operations

`BusinessOperationsController` invokes `IBusinessOperationService` / `BusinessOperationService`, which uses `IBusinessOperationRepository`, `ILogisticsSystemRepository`, and `ITenantContext`. Reads are tenant-scoped. Create/update/deactivate operations and system-operation assignment changes persist records; the delete action soft-deactivates the operation, whereas removing its system association physically deletes only the association. Assignment and lifecycle changes may change impact-analysis results. No cache invalidation or event publication is implemented.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| List operations | GET `/api/business-operations` | `BusinessOperationsController.GetAll` | `IBusinessOperationService` → `IBusinessOperationRepository`; reads tenant operations. | Lists active operations by default, optionally including inactive operations. | Authenticated; `CanViewOperations` (`operations:view`). | Optional query `includeInactive` (boolean, default `false`). | `200` `ResponseDTO<IEnumerable<BusinessOperationResponseDTO>>`; `401`/`403`. |
| Get operation | GET `/api/business-operations/{id:guid}` | `BusinessOperationsController.GetById` | `IBusinessOperationService` → `IBusinessOperationRepository`; tenant-scoped read. | Returns a tenant-owned operation by ID. | Authenticated; `CanViewOperations` (`operations:view`). | Required route `id` (GUID). | `200` `ResponseDTO<BusinessOperationResponseDTO>`; `404` if absent/outside tenant; `401`/`403`. |
| Create operation | POST `/api/business-operations` | `BusinessOperationsController.Create` | `IBusinessOperationService` → `IBusinessOperationRepository`; inserts an active operation with tenant from authenticated context. | Creates a tenant-owned business operation. | Authenticated; `CanManageOperations` (`operations:manage`). | JSON body `CreateBusinessOperationDTO`: required `Name`; optional `Description`; `Criticality` defaults to `Medium`; `AvailabilityRule` defaults to `AllRequired`. | `201` `ResponseDTO<BusinessOperationResponseDTO>`; `400` validation/business failure; `409` duplicate name; `401`/`403`. |
| Update operation | PUT `/api/business-operations/{id:guid}` | `BusinessOperationsController.Update` | `IBusinessOperationService` → `IBusinessOperationRepository`; updates the tenant-owned record. | Updates operation name, description, lifecycle status, criticality, and availability rule. | Authenticated; `CanManageOperations` (`operations:manage`). | Required route `id`; JSON body `UpdateBusinessOperationDTO`: required `Name`, `LifecycleStatus`, `Criticality`, `AvailabilityRule`; optional `Description`. | `200` `ResponseDTO<BusinessOperationResponseDTO>`; `400` validation/business failure; `404` if absent/outside tenant; `409` duplicate name; `401`/`403`. |
| Deactivate operation | DELETE `/api/business-operations/{id:guid}` | `BusinessOperationsController.Delete` | `IBusinessOperationService` → `IBusinessOperationRepository`; sets operation lifecycle to `Inactive`. | Soft-deactivates an operation while preserving its record. | Authenticated; `CanManageOperations` (`operations:manage`). | Required route `id` (GUID). | `200` `ResponseDTO<bool>` (`Data: true`); `404` if absent/outside tenant; `400` for other service failure; `401`/`403`. |
| Assign system | POST `/api/business-operations/{id:guid}/systems/{systemId:guid}` | `BusinessOperationsController.AssignSystem` | `IBusinessOperationService` → operation and system repositories; inserts `SystemBusinessOperation`. | Associates an active tenant system with an active tenant operation. | Authenticated; `CanManageOperations` (`operations:manage`). | Required route `id` (operation GUID) and `systemId` (system GUID); no body. | `201` `ResponseDTO<SystemBusinessOperationResponseDTO>`; `400` invalid/inactive/cross-tenant rule failure; `404` if either record is absent; `409` if already assigned; `401`/`403`. |
| Remove system assignment | DELETE `/api/business-operations/{id:guid}/systems/{systemId:guid}` | `BusinessOperationsController.RemoveSystem` | `IBusinessOperationService` → `IBusinessOperationRepository`; physically removes the association only. | Removes the association without deleting the operation or system. | Authenticated; `CanManageOperations` (`operations:manage`). | Required route `id` (operation GUID) and `systemId` (system GUID). | `200` `ResponseDTO<bool>` (`Data: true`); `404` if association absent/outside tenant; `400` for other service failure; `401`/`403`. |
| List operation systems | GET `/api/business-operations/{id:guid}/systems` | `BusinessOperationsController.GetSystemsForOperation` | `IBusinessOperationService` → `IBusinessOperationRepository`; reads tenant assignments and system names. | Lists systems supporting the specified tenant operation. | Authenticated; `CanViewOperations` (`operations:view`). | Required route `id` (operation GUID). | `200` `ResponseDTO<IEnumerable<SystemBusinessOperationResponseDTO>>`; `404` if operation absent/outside tenant; `400` for other service failure; `401`/`403`. |
| List system operations | GET `/api/business-operations/by-system/{systemId:guid}` | `BusinessOperationsController.GetOperationsForSystem` | `IBusinessOperationService` → operation and system repositories; reads tenant assignments and operation names. | Lists operations supported by the specified tenant system. | Authenticated; `CanViewOperations` (`operations:view`). | Required route `systemId` (GUID). | `200` `ResponseDTO<IEnumerable<SystemBusinessOperationResponseDTO>>`; `404` if system absent/outside tenant; `400` for other service failure; `401`/`403`. |

## Impact Analysis

`ImpactAnalysisController` invokes `IImpactAnalysisService` / `ImpactAnalysisService`, which reads the target system and active business operations using `ILogisticsSystemRepository` and `IBusinessOperationRepository`, then invokes `IGraphEngineService` to traverse dependencies. It computes operation availability and severity in memory. It is read-only and has no cache/event side effects; its result depends on systems, dependencies, and operation assignments.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| Analyze system impact | GET `/api/impact-analysis/{systemId:guid}` | `ImpactAnalysisController.AnalyzeImpact` | `IImpactAnalysisService` → graph service, system repository, operation repository; read-only calculation. | Calculates affected systems and business operations for disruption of an active tenant system. | Authenticated; `CanViewImpactAnalysis` (`impact_analysis:view`). | Required route `systemId` (GUID). | `200` `ResponseDTO<ImpactAnalysisResponseDTO>`; `400` if analysis cannot run; `404` if system absent/outside tenant; `401`/`403`. |
| Analyze system impact (systems alias) | GET `/api/logistics-systems/{systemId:guid}/impact-analysis` | `ImpactAnalysisController.AnalyzeImpact` | Same action and service/repositories as the canonical route; read-only. | Same impact calculation exposed as a logistics-system route alias. | Authenticated; `CanViewImpactAnalysis` (`impact_analysis:view`). | Required route `systemId` (GUID). | `200` `ResponseDTO<ImpactAnalysisResponseDTO>`; `400`, `404`, `401`/`403` as above. |

## Incident Management

`IncidentsController` invokes `IIncidentService` / `IncidentService`, which uses `IIncidentRepository`, `ILogisticsSystemRepository`, `IImpactAnalysisService`, `ITenantContext`, and trusted caller state established during JWT validation. Incident mutations write the incident and its audit-log record in a repository save; updates use a concurrency version and translate EF concurrency conflicts to `409`. Reporting requires an active same-tenant system. Status and note actions apply additional service-level account/role rules. These records are not cached and no events are published.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| List incidents | GET `/api/incidents` | `IncidentsController.GetAll` | `IIncidentService` → `IIncidentRepository`; tenant-scoped, filtered read with failed-system details. | Lists tenant incidents with optional filters. | Authenticated; `CanViewIncidents` (`incidents:view`). | Optional query `status`, `severity`, `type` (nullable enums) and `failedSystemId` (nullable GUID); omitted values do not filter. | `200` `ResponseDTO<IEnumerable<IncidentResponseDTO>>`; `401`/`403`. |
| Get incident | GET `/api/incidents/{id:guid}` | `IncidentsController.GetById` | `IIncidentService` → `IIncidentRepository`; tenant-scoped read. | Retrieves one incident. | Authenticated; `CanViewIncidents` (`incidents:view`). | Required route `id` (GUID). | `200` `ResponseDTO<IncidentResponseDTO>`; `404` if absent/outside tenant; `401`/`403`. |
| Report incident | POST `/api/incidents` | `IncidentsController.Create` | `IIncidentService` → system and incident repositories; inserts incident and initial `CREATED` audit record. | Reports an incident against an active system; `TenantId` is derived from authenticated context. | Authenticated; `CanReportIncidents` (`incidents:report`). | JSON body `CreateIncidentDTO`: required `FailedSystemId`, `Title`, `IncidentType`, `Severity`; optional `Description`, `DetectedAt`. No `TenantId` input. | `201` `ResponseDTO<IncidentResponseDTO>`; `400` validation/business failure; `404` if failed system is absent/outside tenant; `401`/`403`. |
| Update incident | PUT `/api/incidents/{id:guid}` | `IncidentsController.Update` | `IIncidentService` → `IIncidentRepository`; updates incident and writes `METADATA_UPDATED` audit entry; optimistic concurrency. | Updates incident title, description, type, and severity unless already closed. | Authenticated; `CanManageIncidents` (`incidents:manage`). | Required route `id`; JSON body `UpdateIncidentDTO`: required `Title`, `IncidentType`, `Severity`; optional `Description`, `ExpectedVersion`. | `200` `ResponseDTO<IncidentResponseDTO>`; `400` invalid update/closed incident; `404` if absent/outside tenant; `409` concurrency conflict; `401`/`403`. |
| Transition incident status | PATCH `/api/incidents/{id:guid}/status` | `IncidentsController.UpdateStatus` | `IIncidentService` → `IIncidentRepository`; updates lifecycle/version, may append resolution text to description, and writes `STATUS_TRANSITION` audit entry. | Moves an incident through validated lifecycle states, subject to role restrictions and concurrency. | Authenticated; `CanRespondIncidents` (`incidents:respond`), plus service-level transition authorization. | Required route `id`; JSON body `UpdateIncidentStatusDTO`: required `Status`; optional `ResolutionNotes`, `ExpectedVersion`. | `200` `ResponseDTO<IncidentResponseDTO>`; `400` invalid transition/input; `403` service role restriction; `404` if absent/outside tenant; `409` concurrency conflict; `401`/policy `403`. |
| Add investigation note | POST `/api/incidents/{id:guid}/notes` | `IncidentsController.AddNote` | `IIncidentService` → `IIncidentRepository`; appends note text to incident description, increments version, writes `NOTE_ADDED` audit entry. | Adds a note to a non-closed tenant incident. | Authenticated; `CanAddIncidentNotes` (`incidents:add_note`), with an additional service-level role check. | Required route `id`; JSON body `AddIncidentNoteDTO`: required `Note`; optional `ExpectedVersion`. | `200` `ResponseDTO<IncidentResponseDTO>`; `400` invalid/closed incident; `403` service role restriction; `404` if absent/outside tenant; `409` concurrency conflict; `401`/policy `403`. |
| Get incident audit logs | GET `/api/incidents/{id:guid}/audit-logs` | `IncidentsController.GetAuditLogs` | `IIncidentService` → `IIncidentRepository`; reads incident and its audit records. | Retrieves audit history for an incident. | Authenticated; `CanViewIncidents` (`incidents:view`). | Required route `id` (GUID). | `200` `ResponseDTO<IEnumerable<IncidentAuditLogResponseDTO>>`; the service returns an empty list for a missing/out-of-tenant incident rather than a `404`; `401`/`403`. |
| Analyze incident impact | GET `/api/incidents/{id:guid}/impact-analysis` | `IncidentsController.GetImpactAnalysis` | `IIncidentService` → `IIncidentRepository`, then `IImpactAnalysisService` and its graph/system/operation data sources; read-only. | Calculates impact using the failed system recorded on the incident. | Authenticated; `CanViewIncidents` (`incidents:view`). | Required route `id` (GUID). | `200` `ResponseDTO<ImpactAnalysisResponseDTO>`; `400` if calculation fails; `404` if incident absent/outside tenant; `401`/`403`. |

## IAM Management

`IamController` has a class-level `[Authorize(Policy = "RootOnly")]`; all its routes require an authenticated Root account. `IamService` uses `IUserRepository`, `ITenantContext`, and `IPasswordHasher<User>`. Users are selected or created within the Root caller's tenant; email uniqueness is checked globally. Status, role, and password mutations update the user and rotate the security stamp in the cases described by the service. No cache/event subsystem is used.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| List IAM users | GET `/api/iam/users` | `IamController.GetAllUsers` | `IIamService` → `IUserRepository`; reads IAM accounts for the Root caller's tenant. | Lists IAM users for the authenticated Root user's tenant. | `RootOnly` (authenticated role `Root`). | No request parameters. | `200` `ResponseDTO<IEnumerable<IamUserResponseDTO>>`; `401`/`403`. |
| Create IAM user | POST `/api/iam/users` | `IamController.CreateUser` | `IIamService` → `IUserRepository`; inserts an active IAM account in the caller's tenant with no initial role. | Creates an IAM user under the Root caller's tenant. | `RootOnly`. | JSON body `CreateIamUserDTO`: required `Username` (2–50 chars), `Email`, `Password` (8–100 chars). No tenant or role input. | `201` `ResponseDTO<IamUserResponseDTO>`; `400` validation failure; `409` globally duplicate email; `401`/`403`. |
| Update IAM user status | PATCH `/api/iam/users/{id:int}/status` | `IamController.UpdateUserStatus` | `IIamService` → `IUserRepository`; changes status and rotates security stamp when setting inactive. | Activates/deactivates a tenant IAM user, excluding the caller and Root accounts. | `RootOnly`. | Required route `id` (integer); JSON body `UpdateIamUserStatusDTO`: required `Status`. | `200` `ResponseDTO<IamUserResponseDTO>`; `400` prohibited/invalid change; `404` if user absent in tenant; `401`/`403`. |
| Reset IAM user password | POST `/api/iam/users/{id:int}/reset-password` | `IamController.ResetUserPassword` | `IIamService` → `IUserRepository`; hashes new password, rotates security stamp, saves user. | Resets a non-Root tenant user's password and invalidates existing sessions. | `RootOnly`. | Required route `id` (integer); JSON body `ResetIamUserPasswordDTO`: required `NewPassword` (8–100 chars). | `200` `ResponseDTO<object>` with `Data: null`; `400` prohibited/invalid change; `404` if user absent in tenant; `401`/`403`. |
| Assign or remove IAM role | PUT `/api/iam/users/{id:int}/role` | `IamController.AssignRole` | `IIamService` → `IUserRepository` (and role lookup); updates/removes operational role, rotates security stamp, saves user. | Assigns/changes an operational role, or removes it when role input indicates unassigned. | `RootOnly`. | Required route `id` (integer); JSON body `AssignIamUserRoleDTO`: optional `RoleId`, optional `RoleCode`; both may be absent to unassign. | `200` `ResponseDTO<IamUserResponseDTO>`; `400` invalid/missing role or prohibited change; `404` if user absent in tenant; `401`/`403`. |

## RBAC / Authorization

The role catalogue is read through the IAM role-list endpoint below; it does not expose a separate role CRUD API. Permission policies are enforced by `PermissionAuthorizationHandler` using account type and a database-verified role code loaded during JWT validation. Root accounts receive operational permissions within their tenant; unassigned IAM users and unknown roles fail closed.

| API | Method and endpoint | Controller / action | Service → repository / data effect | Purpose | Authorization | Request | Response |
|---|---|---|---|---|---|---|---|
| List roles | GET `/api/iam/roles` | `IamController.GetRoles` | `IIamService` → `IUserRepository.GetRolesAsync`; reads all role records, no writes. | Lists role records; the database configuration seeds `ADMIN`, `HUB_OPERATOR`, and `SECURITY_MANAGER` as operational roles. | `RootOnly`. | No request parameters. | `200` `ResponseDTO<IEnumerable<RoleResponseDTO>>`; `401`/`403`. |

### Permission policy mapping

| Policy on action | Permission string | Role catalogue access |
|---|---|---|
| `CanViewSystems` / `CanManageSystems` | `systems:view` / `systems:manage` | `ADMIN` has both; `HUB_OPERATOR` and `SECURITY_MANAGER` have view only. |
| `CanViewDependencies` / `CanManageDependencies` | `dependencies:view` / `dependencies:manage` | `ADMIN` has both; `HUB_OPERATOR` and `SECURITY_MANAGER` have view only. |
| `CanViewOperations` / `CanManageOperations` | `operations:view` / `operations:manage` | `ADMIN` has both; `HUB_OPERATOR` and `SECURITY_MANAGER` have view only. |
| `CanViewIncidents` / `CanReportIncidents` / `CanManageIncidents` / `CanRespondIncidents` / `CanAddIncidentNotes` | `incidents:view` / `incidents:report` / `incidents:manage` / `incidents:respond` / `incidents:add_note` | `ADMIN` has all; `HUB_OPERATOR` has view, report, respond; `SECURITY_MANAGER` has view, report, respond, add-note. |
| `CanViewImpactAnalysis` / `CanViewGraph` | `impact_analysis:view` / `graph:view` | `ADMIN`, `HUB_OPERATOR`, and `SECURITY_MANAGER` have both. |
| `RootOnly` | Authenticated role `Root` | Applies to all IAM endpoints; it is not an operational role permission. |

`Program.cs` also registers `CanManageIam` (`iam:manage`), but the inspected controllers do not use that policy; `IamController` instead uses `RootOnly`. This is recorded as a policy/configuration discrepancy, not an additional endpoint.

## Cross-cutting security, tenant, and middleware behavior

- **Authentication:** JWT bearer authentication is configured in `Program.cs`. Token validation checks signature, issuer/audience when configured, expiry, user existence and active status, security stamp, tenant claim equality, and account type against the current database user. The current role is also fetched from the database and stored as trusted request state. The request pipeline applies HTTPS redirection, then authentication and authorization, and maps controllers. Swagger is enabled only in Development.
- **Tenant isolation:** `TenantContext` derives the tenant from authenticated JWT claims (`tenant_id`, with supported aliases); it does not read tenant IDs from a request body, query parameter, or route. EF Core global query filters cover users, systems, dependencies, business operations, system-operation associations, incidents, and incident audit logs. Save-change guards reject cross-tenant business writes. Services also explicitly compare tenant IDs in scoped lookups and associations.
- **Tenant-related request values:** No endpoint accepts `TenantId` in a request DTO. Registration accepts optional `TenantName`, which is used as the new tenant's name; the server creates the tenant. Other tenant-owned records use the authenticated tenant context. Route IDs identify records, not tenants.
- **Authorization:** Controller-level `[Authorize]` protects Graph, Impact Analysis, Incidents, Systems, Dependencies, Business Operations, and IAM (with `RootOnly` on IAM). Per-action permission policies are listed above. The Authentication controller has no `[Authorize]` or explicit `[AllowAnonymous]`; `Program.cs` does not configure a fallback authorization policy, so those actions are currently reachable without a bearer token. Explicit `[AllowAnonymous]` would make that public intent unambiguous.
- **Middleware/filters:** No custom HTTP middleware or MVC filters were found. `[ApiController]` model validation and the configured authentication/authorization pipeline are the cross-cutting controller behaviors identified. There is no global exception-to-response mapping visible in the inspected pipeline.
- **Tenant-scoped audit lookup behavior:** `GET /api/incidents/{id}/audit-logs` returns HTTP 200 with an empty list if the incident does not exist or is outside the caller's tenant, unlike the neighboring incident lookup and impact actions, which return 404.
- **Cache/events:** No Redis, `IMemoryCache`, distributed cache, event bus, or publisher was found registered/used in the backend code inspected. CRUD operations affecting systems, dependencies, operation assignments, and incidents therefore do not trigger documented cache invalidation or event publication.

### Potential security and API-contract concerns

- **Authentication route intent:** Registration and sign-in actions are reachable without a bearer token because they have no authorization metadata and no fallback authorization policy exists. They also lack explicit `[AllowAnonymous]`, so the public intent is not self-documenting in controller metadata.
- **Inactive Google-login account behavior:** Password login explicitly rejects inactive users. The existing-user branch of Google login does not perform that status check before returning a token; subsequent protected requests reject the token during `OnTokenValidated` because the database user is inactive. This can produce a successful-looking Google login response with a token that cannot access protected APIs.
- **IAM policy naming mismatch:** `CanManageIam` is registered but unused; IAM routes use `RootOnly`. The actual restriction is Root-only, regardless of the separately named permission policy.
- **Audit lookup status:** The audit-log route returns an empty success response for a nonexistent or cross-tenant incident instead of the `404` returned by similar item lookups. This may make client-side not-found handling inconsistent.

## Coverage and documentation gaps

- The backend has 8 runtime controllers and 40 route templates counted above; all action-level HTTP route attributes in those controllers were inventoried. No minimal API route mappings or other runtime controller files were found. `ControllerPolicyTests` is a test file, not a runtime controller.
- No `Documentation` directory or existing API-documentation file was present when this document was prepared. There is no separate tenant-management HTTP API in the inspected backend.
- Some actions declare only a subset of their actual controller-generated statuses with `[ProducesResponseType]`; the status lists above follow the action branches and service behavior, supplemented by authentication/authorization and `[ApiController]` validation behavior. Generic unhandled exceptions do not have a documented response contract in the inspected code.