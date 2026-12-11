import React from 'react';
import { JobCircularPrintData, PrintableFormId } from '../../types/studio';
import { toBanglaDigits } from '../../utils/banglaDates';

export const JobCircularPrintableSheet: React.FC<{ data: JobCircularPrintData }> = ({
  data,
}) => {
  return (
    <div
      className="bg-white text-slate-900"
      style={{
        fontFamily: "'Noto Sans Bengali', sans-serif",
        padding: '14mm',
        margin: '6mm',
        border: `2px solid ${data.color}`,
        lineHeight: 1.65,
      }}
    >
      <div
        style={{
          textAlign: 'center',
          borderBottom: `2px solid ${data.color}`,
          paddingBottom: 10,
          marginBottom: 14,
        }}
      >
        <div style={{ fontSize: 21, fontWeight: 700, color: data.color }}>{data.org}</div>
        <div style={{ fontSize: 13, color: '#475569' }}>{data.address}</div>
        <div
          style={{
            display: 'inline-block',
            marginTop: 8,
            background: data.color,
            color: '#ffffff',
            padding: '4px 20px',
            borderRadius: 4,
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          {data.heading}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          marginBottom: 14,
          color: '#334155',
        }}
      >
        <span>{data.memo}</span>
        <span>তারিখ: {data.date}</span>
      </div>

      <p style={{ fontSize: 13, marginBottom: 14, textAlign: 'justify' }}>{data.intro}</p>

      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: 12.5,
          marginBottom: 16,
        }}
      >
        <thead>
          <tr style={{ background: data.color, color: '#ffffff' }}>
            <th style={{ border: `1px solid ${data.color}`, padding: 8, width: 44 }}>
              ক্রমিক
            </th>
            <th
              style={{
                border: `1px solid ${data.color}`,
                padding: 8,
                textAlign: 'left',
              }}
            >
              পদের নাম
            </th>
            <th style={{ border: `1px solid ${data.color}`, padding: 8, width: 76 }}>
              পদ সংখ্যা
            </th>
            <th
              style={{
                border: `1px solid ${data.color}`,
                padding: 8,
                textAlign: 'left',
              }}
            >
              বেতন / গ্রেড
            </th>
            <th
              style={{
                border: `1px solid ${data.color}`,
                padding: 8,
                textAlign: 'left',
              }}
            >
              শিক্ষাগত যোগ্যতা ও অভিজ্ঞতা
            </th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={r.id}>
              <td
                style={{
                  border: '1px solid #94a3b8',
                  padding: 8,
                  textAlign: 'center',
                }}
              >
                {toBanglaDigits(i + 1)}
              </td>
              <td style={{ border: '1px solid #94a3b8', padding: 8, fontWeight: 600 }}>
                {r.postTitle}
              </td>
              <td
                style={{
                  border: '1px solid #94a3b8',
                  padding: 8,
                  textAlign: 'center',
                }}
              >
                {r.vacancies}
              </td>
              <td style={{ border: '1px solid #94a3b8', padding: 8 }}>
                {r.gradeSalary}
              </td>
              <td style={{ border: '1px solid #94a3b8', padding: 8 }}>
                {r.qualification}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div
        style={{
          background: '#f8fafc',
          border: '1px solid #cbd5e1',
          borderRadius: 6,
          padding: '10px 12px',
          fontSize: 12.5,
          marginBottom: 16,
        }}
      >
        <div>
          <strong>আবেদনের শর্তাবলী ও ঠিকানা:</strong> {data.instructions}
        </div>
        <div style={{ marginTop: 6 }}>
          <strong>আবেদনের শেষ তারিখ:</strong>{' '}
          <span style={{ color: data.color, fontWeight: 700 }}>{data.deadline}</span>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 44 }}>
        <div
          style={{
            textAlign: 'center',
            borderTop: '1px solid #334155',
            paddingTop: 4,
            width: 190,
            fontSize: 12.5,
          }}
        >
          কর্তৃপক্ষ / স্বাক্ষর
          <br />
          {data.org}
        </div>
      </div>
    </div>
  );
};

export const OfficialFormPrintableSheet: React.FC<{ formId: PrintableFormId }> = ({
  formId,
}) => {
  const cellStyle: React.CSSProperties = {
    padding: 7,
    border: '1px solid #94a3b8',
  };
  const labelCellStyle: React.CSSProperties = {
    ...cellStyle,
    width: '36%',
    fontWeight: 600,
  };

  if (formId === 'frm-nid-correction') {
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '14mm',
          lineHeight: 1.65,
          fontSize: 13,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px solid #0F4C81',
            paddingBottom: 8,
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 700, color: '#0F4C81' }}>
            বাংলাদেশ নির্বাচন কমিশন
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            জাতীয় পরিচয়পত্র (NID) তথ্য সংশোধন / পুনঃমুদ্রণ আবেদন ছক
          </div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
          <tbody>
            {[
              'আবেদনকারীর নাম (বাংলায়)',
              'আবেদনকারীর নাম (ইংরেজিতে)',
              'জাতীয় পরিচয়পত্র নম্বর (NID)',
              'জন্ম তারিখ',
              'পিতার নাম / স্বামীর নাম',
              'মাতার নাম',
              'মোবাইল নম্বর',
              'বর্তমান ও স্থায়ী ঠিকানা',
            ].map((lbl) => (
              <tr key={lbl}>
                <td style={labelCellStyle}>{lbl}</td>
                <td style={{ ...cellStyle, height: lbl.includes('ঠিকানা') ? 42 : undefined }} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>সংশোধনের বিবরণ:</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
          <thead>
            <tr style={{ background: '#f1f5f9' }}>
              <th style={{ ...cellStyle, textAlign: 'left' }}>তথ্যের নাম</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>বর্তমান ভুল তথ্য (NID অনুযায়ী)</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>সংশোধিত সঠিক তথ্য</th>
            </tr>
          </thead>
          <tbody>
            {['১.', '২.', '৩.'].map((num) => (
              <tr key={num}>
                <td style={{ padding: 11, border: '1px solid #94a3b8' }}>{num}</td>
                <td style={{ padding: 11, border: '1px solid #94a3b8' }} />
                <td style={{ padding: 11, border: '1px solid #94a3b8' }} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginBottom: 22 }}>
          <strong>সংযুক্ত প্রমাণকসমূহ (টিক দিন):</strong>
          <br />
          [ ] এসএসসি / সমমান সনদ &nbsp;&nbsp; [ ] ডিজিটাল জন্ম নিবন্ধন সনদ &nbsp;&nbsp; [ ] পাসপোর্ট /
          ড্রাইভিং লাইসেন্স &nbsp;&nbsp; [ ] নাগরিক সনদ
        </div>
        <p style={{ fontSize: 12 }}>
          আমি এই মর্মে অঙ্গীকার করছি যে, উপরে প্রদত্ত সকল তথ্য ও সংযুক্ত কাগজপত্র সম্পূর্ণ সত্য।
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 46 }}>
          <div>তারিখ: .......................</div>
          <div
            style={{
              textAlign: 'center',
              borderTop: '1px solid #334155',
              paddingTop: 4,
              width: 190,
            }}
          >
            আবেদনকারীর স্বাক্ষর ও সিল
          </div>
        </div>
      </div>
    );
  }

  if (formId === 'frm-birth-reg') {
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '14mm',
          lineHeight: 1.65,
          fontSize: 13,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px solid #0369A1',
            paddingBottom: 8,
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 700, color: '#0369A1' }}>
            জন্ম ও মৃত্যু নিবন্ধন কার্যালয়
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            জন্ম নিবন্ধন / তথ্য সংশোধন আবেদন ফরম (খসড়া সংগ্রহ ছক)
          </div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
          <tbody>
            {[
              'নিবন্ধনাধীন ব্যক্তির নাম (বাংলায়)',
              'নাম (ইংরেজিতে - BLOCK LETTERS)',
              'জন্ম তারিখ (ইংরেজি)',
              'লিঙ্গ ও পিতা-মাতার কততম সন্তান',
              'পিতার নাম (বাংলা ও ইংরেজি)',
              'পিতার জন্ম নিবন্ধন ও NID নম্বর',
              'মাতার নাম (বাংলা ও ইংরেজি)',
              'মাতার জন্ম নিবন্ধন ও NID নম্বর',
              'জন্মস্থান (গ্রাম/বাড়ি, ওয়ার্ড, ডাকঘর, উপজেলা, জেলা)',
              'স্থায়ী ও বর্তমান ঠিকানা',
              'অভিভাবকের মোবাইল নম্বর',
            ].map((lbl) => (
              <tr key={lbl}>
                <td style={labelCellStyle}>{lbl}</td>
                <td style={{ ...cellStyle, height: lbl.includes('ঠিকানা') ? 40 : undefined }} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 42 }}>
          <div>তারিখ: .......................</div>
          <div
            style={{
              textAlign: 'center',
              borderTop: '1px solid #334155',
              paddingTop: 4,
              width: 180,
            }}
          >
            আবেদনকারীর স্বাক্ষর
          </div>
        </div>
      </div>
    );
  }

  if (formId === 'frm-bhata') {
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '14mm',
          lineHeight: 1.65,
          fontSize: 13,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px solid #047857',
            paddingBottom: 8,
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 700, color: '#047857' }}>
            সামাজিক নিরাপত্তা কর্মসূচি (সমাজসেবা অধিদপ্তর)
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            বয়স্ক / বিধবা / স্বামী নিগৃহীতা / প্রতিবন্ধী ভাতা আবেদন তথ্য ফরম
          </div>
        </div>
        <div style={{ marginBottom: 10 }}>
          <strong>ভাতার ধরন:</strong> &nbsp; [ ] বয়স্ক ভাতা &nbsp;&nbsp; [ ] বিধবা ও স্বামী
          নিগৃহীতা ভাতা &nbsp;&nbsp; [ ] অস্বচ্ছল প্রতিবন্ধী ভাতা
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
          <tbody>
            {[
              'আবেদনকারীর পূর্ণ নাম',
              'জাতীয় পরিচয়পত্র (NID) নম্বর',
              'জন্ম তারিখ ও বয়স',
              'পিতা / স্বামীর নাম',
              'মাতার নাম',
              'নিজ নামে নিবন্ধিত মোবাইল নম্বর (বিকাশ/নগদ)',
              'ওয়ার্ড নং, গ্রাম, ইউনিয়ন/পৌরসভা, উপজেলা',
              'নমিনীর নাম ও সম্পর্ক',
            ].map((lbl) => (
              <tr key={lbl}>
                <td style={labelCellStyle}>{lbl}</td>
                <td style={{ ...cellStyle, height: lbl.includes('ওয়ার্ড') ? 40 : undefined }} />
              </tr>
            ))}
          </tbody>
        </table>
        <div>
          <strong>প্রয়োজনীয় সংযুক্তি:</strong> ২ কপি পাসপোর্ট ছবি, NID ফটোকপি, সচল নিজস্ব মোবাইল
          নম্বর, বিধবা/প্রতিবন্ধী সনদ (প্রযোজ্য ক্ষেত্রে)।
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 46 }}>
          <div>তারিখ: .......................</div>
          <div
            style={{
              textAlign: 'center',
              borderTop: '1px solid #334155',
              paddingTop: 4,
              width: 190,
            }}
          >
            আবেদনকারীর স্বাক্ষর / টিপসই
          </div>
        </div>
      </div>
    );
  }

  if (formId === 'frm-character-cert') {
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '18mm',
          lineHeight: 1.9,
          fontSize: 14,
          border: '2px double #0F4C81',
          margin: '8mm',
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '1.5px solid #0F4C81',
            paddingBottom: 10,
            marginBottom: 18,
          }}
        >
          <div style={{ fontSize: 19, fontWeight: 700, color: '#0F4C81' }}>
            ইউনিয়ন পরিষদ / পৌরসভা কার্যালয়
          </div>
          <div style={{ fontSize: 13 }}>
            উপজেলা: ................................., জেলা: .................................
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
          <span>স্মারক নং: ............................</span>
          <span>তারিখ: ............................</span>
        </div>
        <div
          style={{
            textAlign: 'center',
            fontSize: 18,
            fontWeight: 700,
            textDecoration: 'underline',
            marginBottom: 22,
          }}
        >
          চারিত্রিক ও নাগরিকত্ব সনদপত্র
        </div>
        <p style={{ textAlign: 'justify' }}>
          এই মর্মে প্রত্যয়ন করা যাচ্ছে যে,{' '}
          <strong>......................................................</strong>, পিতা:{' '}
          <strong>.................................................</strong>, মাতা:{' '}
          <strong>.................................................</strong>, গ্রাম/মহল্লা:{' '}
          <strong>.....................................</strong>, ডাকঘর:{' '}
          <strong>.........................</strong>, উপজেলা:{' '}
          <strong>.........................</strong>, জেলা:{' '}
          <strong>.........................</strong>, জাতীয় পরিচয়পত্র/জন্ম নিবন্ধন নং:{' '}
          <strong>.........................................</strong>। তিনি জন্মসূত্রে বাংলাদেশের নাগরিক
          এবং অত্র এলাকার একজন স্থায়ী বাসিন্দা।
        </p>
        <p style={{ textAlign: 'justify', marginTop: 12 }}>
          আমার জানামতে তিনি কোনো রাষ্ট্রবিরোধী বা সমাজবিরোধী কার্যকলাপের সাথে জড়িত নন। তাহার স্বভাব
          ও চরিত্র উত্তম। আমি তাহার জীবনের সর্বাঙ্গীণ উন্নতি ও মঙ্গল কামনা করি।
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 70 }}>
          <div
            style={{
              textAlign: 'center',
              borderTop: '1px solid #334155',
              paddingTop: 4,
              width: 160,
            }}
          >
            সীলমোহর
          </div>
          <div
            style={{
              textAlign: 'center',
              borderTop: '1px solid #334155',
              paddingTop: 4,
              width: 190,
            }}
          >
            চেয়ারম্যান / মেয়রের স্বাক্ষর
          </div>
        </div>
      </div>
    );
  }

  if (formId === 'frm-family-card-2026') {
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '13mm',
          lineHeight: 1.6,
          fontSize: 12.5,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px solid #0F4C81',
            paddingBottom: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 700, color: '#0F4C81' }}>
            ফ্যামিলি কার্ড ও টিসিবি শুমারি তথ্য সংগ্রহ ফরম-২০২৬
          </div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            ওয়ার্ড / ইউনিয়ন / পৌরসভা কার্যালয়ে দাখিলের খসড়া তথ্য ছক
          </div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
          <tbody>
            {[
              'পরিবারের প্রধানের নাম (বাংলা ও ইংরেজি)',
              'জাতীয় পরিচয়পত্র নম্বর (NID) / জন্ম নিবন্ধন',
              'পিতা / স্বামীর নাম',
              'মাতার নাম',
              'পরিবারের মোট সদস্য সংখ্যা (পুরুষ / নারী)',
              'পেশা ও আনুমানিক মাসিক আয়',
              'নিজস্ব সচল মোবাইল নম্বর (নগদ / বিকাশ যুক্ত)',
              'হোল্ডিং নং, গ্রাম/মহল্লা, ওয়ার্ড, ইউনিয়ন/উপজেলা',
            ].map((lbl) => (
              <tr key={lbl}>
                <td style={labelCellStyle}>{lbl}</td>
                <td style={{ ...cellStyle, height: lbl.includes('হোল্ডিং') ? 38 : undefined }} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>পরিবারের অন্যান্য সদস্যদের তালিকা:</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
          <thead>
            <tr style={{ background: '#f1f5f9' }}>
              <th style={{ ...cellStyle, textAlign: 'center', width: 42 }}>নং</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>সদস্যের নাম</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>সম্পর্ক</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>বয়স / জন্ম তারিখ</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>NID / জন্ম নিবন্ধন নং</th>
            </tr>
          </thead>
          <tbody>
            {['১.', '২.', '৩.', '৪.'].map((num) => (
              <tr key={num}>
                <td style={{ ...cellStyle, textAlign: 'center' }}>{num}</td>
                <td style={{ ...cellStyle, height: 26 }} />
                <td style={cellStyle} />
                <td style={cellStyle} />
                <td style={cellStyle} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 34 }}>
          <div>তারিখ: .......................</div>
          <div style={{ textAlign: 'center', borderTop: '1px solid #334155', paddingTop: 4, width: 190 }}>
            তথ্য প্রদানকারীর স্বাক্ষর
          </div>
        </div>
      </div>
    );
  }

  if (formId === 'frm-voter-transfer-13') {
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '13mm',
          lineHeight: 1.6,
          fontSize: 12.5,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px solid #0F4C81',
            paddingBottom: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600 }}>বাংলাদেশ নির্বাচন কমিশন — ফরম-১৩</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#0F4C81' }}>
            ভোটার এলাকা স্থানান্তর (মাইগ্রেশন) আবেদন ফরম
          </div>
        </div>
        <div style={{ marginBottom: 10 }}>
          বরাবর, উপজেলা / থানা নির্বাচন অফিসার, ......................................................
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
          <tbody>
            {[
              'আবেদনকারীর নাম (বাংলা ও ইংরেজি)',
              'জাতীয় পরিচয়পত্র (NID) নম্বর / ভোটার নং',
              'জন্ম তারিখ ও মোবাইল নম্বর',
              'বর্তমান ভোটার এলাকা (জেলা, উপজেলা, ইউনিয়ন/ওয়ার্ড)',
              'যে এলাকায় স্থানান্তর হতে চান (উপজেলা, ইউনিয়ন, ওয়ার্ড, ভোটার এলাকা)',
              'নতুন ঠিকানায় বসবাসের সময়কাল ও কারণ',
            ].map((lbl) => (
              <tr key={lbl}>
                <td style={labelCellStyle}>{lbl}</td>
                <td style={{ ...cellStyle, height: lbl.includes('এলাকা') ? 38 : undefined }} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginBottom: 18 }}>
          <strong>সংযুক্ত প্রমাণক:</strong> [ ] NID কপি &nbsp; [ ] বিদ্যুৎ/পানি বিলের কপি &nbsp; [ ] বাড়ি ভাড়ার চুক্তিপত্র / হোল্ডিং ট্যাক্স রশিদ &nbsp; [ ] নাগরিক সনদ
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 42 }}>
          <div>শনাক্তকারীর নাম ও স্বাক্ষর (NID সহ): .......................</div>
          <div style={{ textAlign: 'center', borderTop: '1px solid #334155', paddingTop: 4, width: 170 }}>
            আবেদনকারীর স্বাক্ষর
          </div>
        </div>
      </div>
    );
  }

  if (formId === 'frm-warish-sanad' || formId === 'frm-family-sanad') {
    const isWarish = formId === 'frm-warish-sanad';
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '13mm',
          lineHeight: 1.6,
          fontSize: 12.5,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px solid #047857',
            paddingBottom: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 700, color: '#047857' }}>
            {isWarish ? 'ওয়ারিশ সনদপত্র প্রাপ্তির আবেদন ও তথ্য ছক' : 'পারিবারিক সনদপত্র আবেদন ও সদস্য তালিকা ছক'}
          </div>
          <div style={{ fontSize: 13 }}>ইউনিয়ন পরিষদ / পৌরসভা / সিটি কর্পোরেশন কার্যালয়</div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
          <tbody>
            {[
              isWarish ? 'মৃত ব্যক্তির পূর্ণ নাম' : 'পরিবারের প্রধানের পূর্ণ নাম',
              'পিতা / স্বামীর নাম',
              isWarish ? 'মৃত্যু তারিখ ও মৃত্যু নিবন্ধন / NID নং' : 'জাতীয় পরিচয়পত্র (NID) নম্বর',
              'আবেদনকারীর নাম ও সম্পর্ক',
              'গ্রাম/মহল্লা, ওয়ার্ড, ইউনিয়ন/পৌরসভা, উপজেলা, জেলা',
              'আবেদনকারীর মোবাইল নম্বর',
            ].map((lbl) => (
              <tr key={lbl}>
                <td style={labelCellStyle}>{lbl}</td>
                <td style={cellStyle} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>
          {isWarish ? 'আইনানুগ ওয়ারিশগণের তালিকা:' : 'পরিবারের সদস্যদের পূর্ণাঙ্গ বিবরণ:'}
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
          <thead>
            <tr style={{ background: '#f1f5f9' }}>
              <th style={{ ...cellStyle, textAlign: 'center', width: 40 }}>ক্রমিক</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>নাম</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>সম্পর্ক</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>বয়স</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>মন্তব্য / NID</th>
            </tr>
          </thead>
          <tbody>
            {['১.', '২.', '৩.', '৪.', '৫.', '৬.'].map((n) => (
              <tr key={n}>
                <td style={{ ...cellStyle, textAlign: 'center' }}>{n}</td>
                <td style={{ ...cellStyle, height: 24 }} />
                <td style={cellStyle} />
                <td style={cellStyle} />
                <td style={cellStyle} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 34 }}>
          <div>ওয়ার্ড মেম্বার / কাউন্সিলরের সুপারিশ</div>
          <div style={{ textAlign: 'center', borderTop: '1px solid #334155', paddingTop: 4, width: 170 }}>
            আবেদনকারীর স্বাক্ষর
          </div>
        </div>
      </div>
    );
  }

  if (formId === 'frm-death-reg') {
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '14mm',
          lineHeight: 1.65,
          fontSize: 13,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px solid #991B1B',
            paddingBottom: 8,
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 700, color: '#991B1B' }}>
            জন্ম ও মৃত্যু নিবন্ধন কার্যালয় (BDRIS)
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>মৃত্যু নিবন্ধন আবেদন ও তথ্য সংগ্রহ ফরম</div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
          <tbody>
            {[
              'মৃত ব্যক্তির নাম (বাংলা ও ইংরেজি)',
              'মৃত ব্যক্তির NID / জন্ম নিবন্ধন নম্বর',
              'পিতার নাম ও মাতার নাম',
              'স্বামী / স্ত্রীর নাম (প্রযোজ্য ক্ষেত্রে)',
              'জন্ম তারিখ ও মৃত্যুর তারিখ',
              'মৃত্যুর স্থান ও মৃত্যুর কারণ',
              'স্থায়ী ঠিকানা',
              'আবেদনকারীর নাম, সম্পর্ক ও মোবাইল নম্বর',
            ].map((lbl) => (
              <tr key={lbl}>
                <td style={labelCellStyle}>{lbl}</td>
                <td style={cellStyle} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 44 }}>
          <div>তারিখ: .......................</div>
          <div style={{ textAlign: 'center', borderTop: '1px solid #334155', paddingTop: 4, width: 180 }}>
            আবেদনকারীর স্বাক্ষর
          </div>
        </div>
      </div>
    );
  }

  if (formId === 'frm-fuel-application') {
    return (
      <div
        className="bg-white text-slate-900"
        style={{
          fontFamily: "'Noto Sans Bengali', sans-serif",
          padding: '15mm',
          lineHeight: 1.75,
          fontSize: 13.5,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px solid #6D28D9',
            paddingBottom: 8,
            marginBottom: 16,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 700, color: '#6D28D9' }}>
            কৃষি সেচ / জেনারেটর / যানবাহনের জ্বালানি তেল বরাদ্দের আবেদন ফরম
          </div>
        </div>
        <p style={{ marginBottom: 12 }}>
          বরাবর, উপজেলা নির্বাহী অফিসার / সংশ্লিষ্ট কর্তৃপক্ষ, উপজেলা: ................................., জেলা: .................................
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
          <tbody>
            {[
              'আবেদনকারীর নাম ও পিতার নাম',
              'জাতীয় পরিচয়পত্র (NID) ও মোবাইল নম্বর',
              'গ্রাম / ইউনিয়ন / প্রতিষ্ঠানের ঠিকানা',
              'যন্ত্র / যানবাহনের ধরন (শ্যালো মেশিন / ট্রাক্টর / জেনারেটর)',
              'জ্বালানি তেলের ধরন ও পরিমাণ (ডিজেল / পেট্রোল / অকটেন - লিটার)',
              'ব্যবহারের উদ্দেশ্য ও সময়কাল',
            ].map((lbl) => (
              <tr key={lbl}>
                <td style={labelCellStyle}>{lbl}</td>
                <td style={cellStyle} />
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 46 }}>
          <div>তারিখ: .......................</div>
          <div style={{ textAlign: 'center', borderTop: '1px solid #334155', paddingTop: 4, width: 190 }}>
            আবেদনকারীর স্বাক্ষর
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="bg-white text-slate-900"
      style={{
        fontFamily: "'Noto Sans Bengali', sans-serif",
        padding: '14mm',
        lineHeight: 1.65,
        fontSize: 13,
      }}
    >
      <div
        style={{
          textAlign: 'center',
          borderBottom: '2px solid #B45309',
          paddingBottom: 8,
          marginBottom: 14,
        }}
      >
        <div style={{ fontSize: 17, fontWeight: 700, color: '#B45309' }}>
          ট্রেড লাইসেন্স আবেদন ফরম
        </div>
        <div style={{ fontSize: 13 }}>নতুন লাইসেন্স / নবায়নের তথ্য সংগ্রহ ছক</div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
        <tbody>
          {[
            'প্রতিষ্ঠানের নাম (বাংলা ও ইংরেজি)',
            'প্রোপ্রাইটর / মালিকের নাম',
            'পিতা / স্বামীর নাম',
            'জাতীয় পরিচয়পত্র (NID) ও TIN নম্বর',
            'ব্যবসার ধরন (উদা: কম্পিউটার ও ফটো স্টুডিও)',
            'ব্যবসা প্রতিষ্ঠানের সম্পূর্ণ ঠিকানা',
            'দোকান ভাড়ার চুক্তিপত্র / নিজস্ব দলিল নং',
            'সচল মোবাইল নম্বর',
          ].map((lbl) => (
            <tr key={lbl}>
              <td style={labelCellStyle}>{lbl}</td>
              <td style={{ ...cellStyle, height: lbl.includes('ঠিকানা') ? 40 : undefined }} />
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 46 }}>
        <div>তারিখ: .......................</div>
        <div
          style={{
            textAlign: 'center',
            borderTop: '1px solid #334155',
            paddingTop: 4,
            width: 190,
          }}
        >
          আবেদনকারীর স্বাক্ষর
        </div>
      </div>
    </div>
  );
};
