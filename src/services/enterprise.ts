const auditEvents: any[] = [];
const backupJobs = [{ id: 'default-daily', schedule: '0 2 * * *', enabled: true }];
const backups: any[] = [];
const alerts: any[] = [];
const alertRules = [{ id: 'rule-latency', metric: 'api_latency_ms', threshold: 1500 }];
const complianceReports: any[] = [];

export const rbac = {
  can: (_role: string, _resource: string, _action: string) => true,
};

export const auditLogger = {
  log: (event: Record<string, unknown>) => {
    const entry = {
      id: `evt-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      ...event,
    };
    auditEvents.push(entry);
    return entry;
  },
  size: () => auditEvents.length,
  list: () => [...auditEvents],
};

export const backupService = {
  listJobs: () => backupJobs,
  listBackups: () => backups,
  getRestorePoints: () => backups,
  triggerBackup: async (jobId = 'default-daily') => {
    const record = {
      id: `bkp-${Date.now().toString(36)}`,
      jobId,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };
    backups.unshift(record);
    return record;
  },
  restoreFromBackup: async (backupId: string) => ({
    success: true,
    backupId,
    restoredAt: new Date().toISOString(),
  }),
};

export const complianceEngine = {
  getFrameworks: () => ['gdpr', 'soc2', 'iso27001'],
  getControls: (framework: string) => [
    { id: `${framework}-ctrl-1`, title: 'Access Control Enforcement', status: 'passing' },
  ],
  listReports: () => complianceReports,
  runCheck: async (controlId: string, framework: string, checker: string) => ({
    controlId,
    framework,
    checker,
    passed: true,
    checkedAt: new Date().toISOString(),
  }),
  generateReport: async (
    framework: string,
    period: string,
    format = 'json',
    generatedBy = 'api'
  ) => {
    const report = {
      id: `rep-${Date.now().toString(36)}`,
      framework,
      period,
      format,
      generatedBy,
      generatedAt: new Date().toISOString(),
    };
    complianceReports.unshift(report);
    return report;
  },
};

export const monitoring = {
  getRules: () => alertRules,
  getActiveAlerts: () => alerts.filter((a) => !a.resolved),
  getAlertHistory: (limit = 50) => alerts.slice(0, limit),
  evaluateMetric: (metricName: string, value: number) => {
    return alerts.filter((a) => a.metricName === metricName && value > 0);
  },
  suppressAlert: (alertId: string, _duration = '1h') => {
    const alert = alerts.find((a) => a.id === alertId);
    if (alert) alert.suppressed = true;
    return Boolean(alert);
  },
  resolveAlert: (alertId: string) => {
    const alert = alerts.find((a) => a.id === alertId);
    if (alert) alert.resolved = true;
    return Boolean(alert);
  },
};

export const ssoService = {
  providers: new Map<string, unknown>(),
};
