import React from 'react';
import { PrintJobPayload } from '../../types/studio';
import {
  CashMemoPrintableSheet,
  CvPrintableSheet,
  LetterheadPrintableSheet,
  ReadyDocPrintableSheet,
} from './PrintableTemplates';
import {
  JobCircularPrintableSheet,
  OfficialFormPrintableSheet,
} from './StudioPrintableDocuments';

export const PrintPortalContent: React.FC<{ printJob: PrintJobPayload }> = ({
  printJob,
}) => {
  return (
    <div data-print-ready="1">
      {printJob.type === 'sheet-image' && (
        <img
          src={printJob.dataUrl}
          alt={printJob.title}
          style={{
            width: printJob.pageSize === '4R' ? '4in' : '210mm',
            height: printJob.pageSize === '4R' ? '6in' : '297mm',
            display: 'block',
            objectFit: 'contain',
            margin: 0,
            padding: 0,
          }}
        />
      )}
      {printJob.type === 'cv-html' && (
        <CvPrintableSheet data={printJob.cvData} template={printJob.template} />
      )}
      {printJob.type === 'receipt-html' && (
        <div className="pt-4">
          <CashMemoPrintableSheet
            receipt={printJob.receipt}
            shopProfile={printJob.shopProfile}
          />
        </div>
      )}
      {printJob.type === 'letterhead-html' && (
        <LetterheadPrintableSheet
          data={printJob.letterhead}
          logoUrl={printJob.logoUrl}
        />
      )}
      {printJob.type === 'circular-html' && (
        <JobCircularPrintableSheet data={printJob.circular} />
      )}
      {printJob.type === 'bd-form-html' && (
        <OfficialFormPrintableSheet formId={printJob.formId} />
      )}
      {printJob.type === 'ready-doc-html' && (
        <ReadyDocPrintableSheet doc={printJob.doc} />
      )}
    </div>
  );
};
