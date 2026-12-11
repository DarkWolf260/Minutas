import type { MinutasDatabase } from '@/lib/db/db';
import type { Report } from '@/lib/types';
import {
  buildArchivedFormData,
  buildStatisticsOverrideFormData,
  isReportArchived,
  type ArchiveMetadataInput,
} from '@/lib/reports/archive';
import { safeWrite, silentWrite } from './base.repository';
import { map } from 'rxjs';

export function createReportRepository(db: MinutasDatabase | null, workspace_id: string, _isCloud?: boolean) {
  const ws = workspace_id;

  if (!db) throw new Error('Database not initialized');

  const watchAll = () =>
    db.reports.find({
      selector: { workspace_id: ws },
      sort: [{ timestamp: 'desc' }],
    }).$.pipe(
      map(docs => docs.map(d => (typeof d.toJSON === 'function' ? d.toJSON() : d) as Report))
    );

  const findAll = () =>
    db.reports
      .find({
        selector: { workspace_id: ws },
        sort: [{ timestamp: 'desc' }],
      })
      .exec();

  const add = async (report: Report) =>
    silentWrite(
      () => db.reports.insert(report),
      { feature: 'Reports' }
    );

  const update = async (validatedReport: Report) =>
    silentWrite(
      async () => {
        const doc = await db.reports.findOne(validatedReport.id).exec();
        if (!doc) throw new Error('Reporte no encontrado.');
        const { id, workspace_id, _rev, ...patchData } = validatedReport as any;
        await doc.patch(patchData as Partial<Report>);
      },
      { feature: 'Reports' }
    );

  const archiveMany = async (reportIds: string[], meta: ArchiveMetadataInput) =>
    silentWrite(
      async () => {
        const archivedAt = meta.archived_at || new Date().toISOString();
        await Promise.all(
          reportIds.map(async (reportId) => {
            const doc = await db.reports.findOne(reportId).exec();
            if (!doc) return;
            const current = (typeof doc.toJSON === 'function' ? doc.toJSON() : doc) as Report;
            const nextFormData = buildArchivedFormData(
              current.form_data as Record<string, unknown> | undefined,
              { ...meta, archived_at: archivedAt }
            );
            await doc.patch({ form_data: nextFormData as any });
          })
        );
      },
      { feature: 'Reports' }
    );

  const updateStatisticsOverride = async (reportId: string, categories: string[] | null) =>
    safeWrite(
      async () => {
        const doc = await db.reports.findOne(reportId).exec();
        if (!doc) throw new Error('Reporte no encontrado.');
        const current = (typeof doc.toJSON === 'function' ? doc.toJSON() : doc) as Report;
        const nextFormData = buildStatisticsOverrideFormData(
          current.form_data as Record<string, unknown> | undefined,
          categories
        );
        await doc.patch({ form_data: nextFormData as any });
      },
      {
        feature: 'Reports',
        successMessage:
          categories === null
            ? 'Estadísticas restauradas al cálculo automático.'
            : 'Estadísticas del reporte actualizadas.',
        errorMessage: 'Error al actualizar las estadísticas del reporte.',
      }
    );

  const remove = async (reportId: string) =>
    silentWrite(
      async () => {
        const doc = await db.reports.findOne(reportId).exec();
        if (doc) await doc.remove();
      },
      { feature: 'Reports' }
    );

  const clearActive = async () =>
    safeWrite(
      async () => {
        const allDocs = await db.reports
          .find({ selector: { workspace_id: ws } })
          .exec();
        const activeDocs = allDocs.filter((d) => {
          const json = (typeof d.toJSON === 'function' ? d.toJSON() : d) as Report;
          return !isReportArchived(json);
        });
        await Promise.all(activeDocs.map((d) => d.remove()));
      },
      { feature: 'Reports', successMessage: 'Las novedades de la guardia actual han sido limpiadas.' }
    );

  const clearAll = async () =>
    safeWrite(
      async () => {
        const allDocs = await db.reports
          .find({ selector: { workspace_id: ws } })
          .exec();
        await Promise.all(allDocs.map((d) => d.remove()));
      },
      { feature: 'Reports', successMessage: 'Todos los reportes han sido eliminados.' }
    );

  return {
    watchAll,
    findAll,
    add,
    update,
    archiveMany,
    updateStatisticsOverride,
    remove,
    clearActive,
    clearAll,
  };
}

export type ReportRepository = ReturnType<typeof createReportRepository>;


