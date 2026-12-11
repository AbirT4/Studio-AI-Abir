import React, { useMemo, useState } from 'react';
import {
  FileDown,
  FileText,
  Loader2,
  Printer,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import {
  CustomerProfile,
  PrintJobPayload,
  ReadyDocPrintData,
} from '../../types/studio';
import { ReadyDocPrintableSheet } from '../print/PrintableTemplates';
import { exportReadyDocToA4Pdf } from '../../utils/documentPdfExport';
import { logSilentActivity } from '../../utils/activityLogger';

interface ReadyDocTemplatesModuleProps {
  customerProfiles: CustomerProfile[];
  onTriggerPrint: (payload: PrintJobPayload) => void;
}

type DocTemplateCategory =
  | 'all'
  | 'land'
  | 'up'
  | 'affidavit'
  | 'school'
  | 'official';

interface DocTemplateVars {
  applicantName: string;
  fatherName: string;
  motherName: string;
  nidNo: string;
  phone: string;
  address: string;
  officeLocation: string;
  dateText: string;
  extraField1: string; // e.g., Mouza / Khatian / Missing Doc / Class / Roll
  extraField2: string; // e.g., Dag / Amount / Wrong vs Correct info
}

interface ReadyDocTemplateDef {
  id: string;
  category: Exclude<DocTemplateCategory, 'all'>;
  titleBn: string;
  subtitle: string;
  extraLabel1?: string;
  extraPlaceholder1?: string;
  extraLabel2?: string;
  extraPlaceholder2?: string;
  defaultStampGapMm?: number;
  build: (v: DocTemplateVars) => Omit<ReadyDocPrintData, 'stampPaperTopGapMm' | 'fontFamily'>;
}

function getTodayBdDateString(): string {
  try {
    return new Date().toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const DEFAULT_VARS: DocTemplateVars = {
  applicantName: 'মোঃ রফিকুল ইসলাম',
  fatherName: 'মোঃ আব্দুল করিম',
  motherName: 'মোসাঃ আছিয়া খাতুন',
  nidNo: '১৯৯৫২৬৯৮৭৪১২৩',
  phone: '01711-000000',
  address: 'গ্রাম: সোনাপুর, ডাকঘর: মিরপুর, উপজেলা: সাভার, জেলা: ঢাকা',
  officeLocation: 'সাভার, ঢাকা',
  dateText: `তারিখ: ${getTodayBdDateString()}`,
  extraField1: 'মৌজা: সোনাপুর, জে.এল নং: ৪৫, খতিয়ান নং: ১২৩',
  extraField2: 'দাগ নং: ৫৪০, জমির পরিমাণ: ১০ শতাংশ',
};

const DOC_TEMPLATES: ReadyDocTemplateDef[] = [
  {
    id: 'land_mutation',
    category: 'land',
    titleBn: 'জমির নামজারি (Mutation) আবেদন',
    subtitle: 'সহকারী কমিশনার (ভূমি) বরাবর খতিয়ান ও নামজারি আবেদন',
    extraLabel1: 'মৌজা, জে.এল ও খতিয়ান নং',
    extraLabel2: 'দাগ নং ও জমির পরিমাণ',
    build: (v) => ({
      templateId: 'land_mutation',
      title: 'জমির নামজারি (Mutation) আবেদন',
      recipientBlock: `বরাবর,\nসহকারী কমিশনার (ভূমি)\n${v.officeLocation}।`,
      dateText: v.dateText,
      subject: 'বিষয়: ক্রয়/উত্তরাধিকার সূত্রে প্রাপ্ত জমির নামজারি (মিউটেশন) করার জন্য আবেদন।',
      bodyParagraphs: [
        'মহোদয়,',
        `বিনীত নিবেদন এই যে, আমি নিম্নস্বাক্ষরকারী ${v.applicantName}, পিতা: ${v.fatherName}, মাতা: ${v.motherName}, জাতীয় পরিচয়পত্র নং: ${v.nidNo}, ঠিকানা: ${v.address}। আমি বৈধ দলিল/উত্তরাধিকার মূলে নিম্নবর্ণিত তফসিলভুক্ত জমির মালিক ও দখলদার হইয়াছি।`,
        `তফসিল বিবরণী: ${v.extraField1}, ${v.extraField2}। উক্ত জমির হালনাগাদ ভূমি উন্নয়ন কর পরিশোধিত রহিয়াছে এবং আমার নামে পৃথক নামজারি খতিয়ান খোলা একান্ত প্রয়োজন।`,
        'অতএব, মহোদয়ের নিকট বিনীত প্রার্থনা এই যে, প্রয়োজনীয় কাগজপত্র যাচাইপূর্বক আমার নামে উক্ত জমির নামজারি ও জমাভাগ অনুমোদন করিতে মর্জি হয়।',
      ],
      signatureRightLabel: `বিনীত নিবেদক,\n${v.applicantName}\nমোবাইল: ${v.phone}`,
    }),
  },
  {
    id: 'land_khatian_corr',
    category: 'land',
    titleBn: 'খতিয়ান ও দাগ তথ্য সংশোধন আবেদন',
    subtitle: 'আরএস / বিএস খতিয়ানে নাম বা অংশ ভুল সংশোধনের মিস কেস আবেদন',
    extraLabel1: 'ভুল রেকর্ড / খতিয়ান বিবরণ',
    extraLabel2: 'প্রস্তাবিত সঠিক তথ্য',
    build: (v) => ({
      templateId: 'land_khatian_corr',
      title: 'খতিয়ান ও দাগ তথ্য সংশোধন আবেদন',
      recipientBlock: `বরাবর,\nসহকারী কমিশনার (ভূমি) / রাজস্ব কর্মকর্তা\n${v.officeLocation}।`,
      dateText: v.dateText,
      subject: 'বিষয়: খতিয়ানের করণিক ভুল (নাম/অংশ/দাগ) সংশোধনের আবেদন।',
      bodyParagraphs: [
        'মহোদয়,',
        `যথাবিহীত সম্মানপূর্বক নিবেদন এই যে, আমি ${v.applicantName}, পিতা: ${v.fatherName}, ঠিকানা: ${v.address}। আমার ভোগদখলীয় জমির খতিয়ানে করণিক/লিপিকর ত্রুটিবশত ভুল তথ্য লিপিবদ্ধ হইয়াছে।`,
        `বর্তমান ভুল বিবরণ: ${v.extraField1}।\nপ্রকৃত ও সঠিক বিবরণ: ${v.extraField2}।`,
        'সংযুক্ত মূল দলিল, পূর্ববর্তী খতিয়ান ও জাতীয় পরিচয়পত্র অনুযায়ী উক্ত ভুলটি সংশোধন করিয়া নূতন সংশোধিত খতিয়ান প্রদানের জন্য বিনীত অনুরোধ জানাইতেছি।',
      ],
      signatureRightLabel: `বিনীত,\n${v.applicantName}\nNID: ${v.nidNo}`,
    }),
  },
  {
    id: 'land_baina',
    category: 'land',
    titleBn: 'জমি বিক্রয়ের বায়নাপত্র / অঙ্গীকারনামা',
    subtitle: 'নন-জুডিশিয়াল স্ট্যাম্পে ব্যবহারের উপযোগী বায়না চুক্তি খসড়া',
    extraLabel1: 'তফসিল ও মৌজা বিবরণ',
    extraLabel2: 'মূল্য ও বায়না টাকার পরিমাণ',
    defaultStampGapMm: 55,
    build: (v) => ({
      templateId: 'land_baina',
      title: 'জমি বিক্রয়ের বায়নাপত্র / অঙ্গীকারনামা',
      headerBanner: 'জমি বিক্রয়ের বায়নাপত্র / অঙ্গীকারনামা',
      recipientBlock: `১ম পক্ষ (বিক্রেতা): ${v.applicantName}, পিতা: ${v.fatherName}, NID: ${v.nidNo}, ঠিকানা: ${v.address}।`,
      dateText: v.dateText,
      subject: 'উভয় পক্ষের সম্মতিক্রমে জমি বিক্রয় চুক্তিনামা',
      bodyParagraphs: [
        `বিসমিল্লাহির রাহমানির রাহিম। অদ্য ${v.dateText} তারিখে স্বেচ্ছায়, সুস্থ মস্তিষ্কে ও বিনা প্ররোচনায় নিম্নবর্ণিত শর্তসাপেক্ষে এই বায়নাপত্র দলিল সম্পাদন করিলাম।`,
        `জমির তফসিল: ${v.extraField1}। নির্ধারিত মূল্য ও পরিশোধ বিবরণ: ${v.extraField2}।`,
        'বিক্রেতা আগামী ৯০ (নব্বই) দিনের মধ্যে জমির যাবতীয় কাগজপত্র ও নামজারি সম্পন্ন করিয়া ক্রেতার বরাবর অবশিষ্ট মূল্য গ্রহণপূর্বক সাফ কবলা দলিল রেজিস্ট্রি করিয়া দিতে বাধ্য থাকিবেন।',
        'সাক্ষীগণের সম্মুখে পাঠ করিয়া ও বুঝিয়া নিম্নস্বাক্ষর প্রদান করিলাম।',
      ],
      signatureLeftLabel: 'সাক্ষীগণের স্বাক্ষর:\n১.\n২.',
      signatureRightLabel: `১ম পক্ষের স্বাক্ষর\n${v.applicantName}`,
    }),
  },
  {
    id: 'up_warish',
    category: 'up',
    titleBn: 'ওয়ারিশান সনদপত্রের আবেদন',
    subtitle: 'ইউনিয়ন পরিষদ চেয়ারম্যান / পৌর মেয়র বরাবর উত্তরাধিকার সনদ আবেদন',
    extraLabel1: 'মৃত ব্যক্তির নাম ও মৃত্যুর তারিখ',
    extraLabel2: 'ওয়ারিশগণের নাম ও সম্পর্ক',
    build: (v) => ({
      templateId: 'up_warish',
      title: 'ওয়ারিশান সনদপত্র প্রাপ্তির আবেদন',
      recipientBlock: `বরাবর,\nচেয়ারম্যান / প্রশাসক\nসংযুক্ত ইউনিয়ন পরিষদ / পৌরসভা, ${v.officeLocation}।`,
      dateText: v.dateText,
      subject: 'বিষয়: ওয়ারিশান (উত্তরাধিকার) সনদপত্র প্রদানের জন্য আবেদন।',
      bodyParagraphs: [
        'মহোদয়,',
        `সবিনয় নিবেদন এই যে, আমি ${v.applicantName}, পিতা: ${v.fatherName}, ঠিকানা: ${v.address}, মোবাইল: ${v.phone}। আমার নিকটাত্মীয় (${v.extraField1}) মৃত্যুবরণ করিয়াছেন।`,
        `মৃত্যুকালে তিনি নিম্নোক্ত বৈধ ওয়ারিশগণ রাখিয়া গিয়াছেন: ${v.extraField2}। জমি নামজারি ও ব্যাংক/সরকারি দাপ্তরিক কাজের জন্য একটি প্রত্যয়িত ওয়ারিশান সনদপত্র জরুরি প্রয়োজন।`,
        'অতএব, সরেজমিন তদন্ত ও ওয়ার্ড মেম্বারের সুপারিশক্রমে আমাদের অনুকূলে ওয়ারিশান সনদপত্র ইস্যু করিতে আজ্ঞা হয়।',
      ],
      signatureLeftLabel: 'ওয়ার্ড মেম্বার / কাউন্সিলরের সুপারিশ',
      signatureRightLabel: `বিনীত আবেদনকারী,\n${v.applicantName}`,
    }),
  },
  {
    id: 'up_character',
    category: 'up',
    titleBn: 'নাগরিকত্ব ও চারিত্রিক সনদ আবেদন',
    subtitle: 'চাকরি, পাসপোর্ট বা শিক্ষা প্রতিষ্ঠানের জন্য নাগরিক/চারিত্রিক সনদপত্র',
    extraLabel1: 'ওয়ার্ড নং ও হোল্ডিং নং',
    extraLabel2: 'প্রয়োজনের কারণ (চাকরি/পাসপোর্ট)',
    build: (v) => ({
      templateId: 'up_character',
      title: 'নাগরিকত্ব ও চারিত্রিক সনদপত্রের আবেদন',
      recipientBlock: `বরাবর,\nচেয়ারম্যান / মেয়র\n${v.officeLocation}।`,
      dateText: v.dateText,
      subject: 'বিষয়: নাগরিকত্ব ও চারিত্রিক সনদপত্র প্রদানের আবেদন।',
      bodyParagraphs: [
        'মহোদয়,',
        `বিনীত নিবেদন এই যে, আমি ${v.applicantName}, পিতা: ${v.fatherName}, মাতা: ${v.motherName}, জাতীয় পরিচয়পত্র নং: ${v.nidNo}। আমি অত্র ইউনিয়ন/পৌরসভার (${v.extraField1}) একজন জন্মসূত্রে ও স্থায়ী বাসিন্দা। ঠিকানা: ${v.address}।`,
        `আমি কোনো রাষ্ট্রবিরোধী বা অনৈতিক কর্মকাণ্ডের সাথে জড়িত নহি। আমার ${v.extraField2} সংক্রান্ত কাজে জমা দেওয়ার জন্য একটি নাগরিকত্ব ও চারিত্রিক সনদপত্র প্রয়োজন।`,
        'অতএব, আমাকে উক্ত সনদপত্র প্রদান করিয়া বাধিত করিবেন।',
      ],
      signatureRightLabel: `বিনীত,\n${v.applicantName}\nমোবাইল: ${v.phone}`,
    }),
  },
  {
    id: 'up_birth_corr',
    category: 'up',
    titleBn: 'জন্ম নিবন্ধন তথ্য সংশোধন আবেদন',
    subtitle: 'নিবন্ধকের কার্যালয়ে নাম, পিতা/মাতা বা জন্মতারিখ সংশোধন আবেদন',
    extraLabel1: 'জন্ম নিবন্ধন নং ও বর্তমান তথ্য',
    extraLabel2: 'সংশোধিত সঠিক তথ্য',
    build: (v) => ({
      templateId: 'up_birth_corr',
      title: 'জন্ম নিবন্ধন তথ্য সংশোধন আবেদন',
      recipientBlock: `বরাবর,\nনিবন্ধক ও চেয়ারম্যান / সচিব\n${v.officeLocation}।`,
      dateText: v.dateText,
      subject: 'বিষয়: জন্ম নিবন্ধন সনদে ভুল তথ্য সংশোধনের জন্য আবেদন।',
      bodyParagraphs: [
        'জনাব,',
        `যথাবিহীত সম্মানপূর্বক নিবেদন এই যে, আমার জন্ম নিবন্ধন সনদে (${v.extraField1}) লিপিবদ্ধকরণে অনিচ্ছাকৃত ভুল হইয়াছে। আমার বর্তমান ঠিকানা: ${v.address}।`,
        `আমার এসএসসি/জাতীয় পরিচয়পত্র ও মূল নথিপত্র অনুযায়ী প্রকৃত সঠিক তথ্য হইবে: ${v.extraField2}।`,
        'প্রয়োজনীয় প্রমাণক সংযুক্ত করিয়া জন্ম নিবন্ধন তথ্যটি অনলাইনে সংশোধনের জন্য বিনীত অনুরোধ জানাইতেছি।',
      ],
      signatureRightLabel: `আবেদনকারী,\n${v.applicantName}\nমোবাইল: ${v.phone}`,
    }),
  },
  {
    id: 'affidavit_name',
    category: 'affidavit',
    titleBn: 'নাম ও জন্মতারিখ সংশোধনের হলফনামা',
    subtitle: 'নন-জুডিশিয়াল স্ট্যাম্প পেপারের জন্য প্রিন্ট-রেডি এফিডেভিট খসড়া',
    extraLabel1: 'ভুল নাম / তথ্য (কাগজে যা আছে)',
    extraLabel2: 'প্রকৃত সঠিক নাম / তথ্য',
    defaultStampGapMm: 65,
    build: (v) => ({
      templateId: 'affidavit_name',
      title: 'হলফনামা (AFFIDAVIT)',
      headerBanner: 'হলফনামা (নোটারী পাবলিক / প্রথম শ্রেণির ম্যাজিস্ট্রেট)',
      recipientBlock: `হলফকারী: ${v.applicantName}, পিতা: ${v.fatherName}, মাতা: ${v.motherName}, জাতীয় পরিচয়পত্র নং: ${v.nidNo}, স্থায়ী ঠিকানা: ${v.address}।`,
      dateText: v.dateText,
      subject: 'বিষয়: শিক্ষাগত/সরকারি কাগজপত্রে নাম ও তথ্য অভিন্নতার হলফনামা।',
      bodyParagraphs: [
        `আমি ${v.applicantName}, ধর্ম: ইসলাম/সনাতন, জাতীয়তা: বাংলাদেশি, বয়স: প্রাপ্তবয়স্ক, স্বেচ্ছায় ও সজ্ঞানে নিম্নলিখিত মর্মে হলফপূর্বক ঘোষণা করিতেছি যে:`,
        `১। আমার কতিপয় কাগজপত্রে অনিচ্ছাকৃতভাবে ভুলক্রমে "${v.extraField1}" লিপিবদ্ধ রহিয়াছে।`,
        `২। প্রকৃতপক্ষে আমার সঠিক নাম ও তথ্য হইল "${v.extraField2}"। উল্লেখিত উভয় নামই একই ও অভিন্ন ব্যক্তির (অর্থাৎ আমার নিজস্ব) নাম।`,
        '৩। অত্র হলফনামায় প্রদত্ত সকল তথ্য আমার জ্ঞান ও বিশ্বাসমতে সম্পূর্ণ সত্য এবং ইহা ভবিষ্যতে প্রমাণক দলিল হিসাবে গণ্য হইবে।',
      ],
      signatureLeftLabel: 'শনাক্তকারী এডভোকেট',
      signatureRightLabel: `হলফকারীর স্বাক্ষর\n${v.applicantName}`,
    }),
  },
  {
    id: 'gd_lost_doc',
    category: 'affidavit',
    titleBn: 'হারানো ডকুমেন্টের সাধারণ ডায়েরি (জিডি)',
    subtitle: 'হারানো NID, সার্টিফিকেট, মোবাইল বা পাসপোর্টের জন্য থানায় জিডি আবেদন',
    extraLabel1: 'হারানো জিনিস / ডকুমেন্ট ও নম্বর',
    extraLabel2: 'হারানোর স্থান ও সম্ভাব্য সময়',
    build: (v) => ({
      templateId: 'gd_lost_doc',
      title: 'সাধারণ ডায়েরি (জিডি) করার আবেদন',
      recipientBlock: `বরাবর,\nভারপ্রাপ্ত কর্মকর্তা (ওসি)\nসংশ্লিষ্ট থানা, ${v.officeLocation}।`,
      dateText: v.dateText,
      subject: 'বিষয়: হারানো কাগজপত্র/সামগ্রী সংক্রান্ত সাধারণ ডায়েরি (জিডি) ভুক্ত করার আবেদন।',
      bodyParagraphs: [
        'জনাব,',
        `বিনীত নিবেদন এই যে, আমি ${v.applicantName}, পিতা: ${v.fatherName}, জাতীয় পরিচয়পত্র নং: ${v.nidNo}, ঠিকানা: ${v.address}, মোবাইল: ${v.phone}।`,
        `গত ${v.extraField2} তারিখে আমার নিম্নোক্ত প্রয়োজনীয় সামগ্রী/কাগজপত্র অসাবধানতাবশত হারাইয়া গিয়াছে: ${v.extraField1}। সম্ভাব্য সকল স্থানে খোঁজাখুঁজি করিয়াও এখন পর্যন্ত পাওয়া যায় নাই।`,
        'অতএব, ভবিষ্যতের আইনি নিরাপত্তা ও পুনরায় উত্তোলনের সুবিধার্থে বিষয়টি আপনার থানায় সাধারণ ডায়েরি হিসাবে লিপিবদ্ধ করিয়া জিডির কপি প্রদানে মর্জি হয়।',
      ],
      signatureRightLabel: `বিনীত,\n${v.applicantName}\nমোবাইল: ${v.phone}`,
    }),
  },
  {
    id: 'school_tc',
    category: 'school',
    titleBn: 'ট্রান্সফার সার্টিফিকেট (TC) ও প্রশংসাপত্র',
    subtitle: 'প্রধান শিক্ষক / অধ্যক্ষ বরাবর ছাড়পত্র ও প্রশংসাপত্রের আবেদন',
    extraLabel1: 'শ্রেণি, শাখা ও রোল নং',
    extraLabel2: 'প্রতিষ্ঠানের নাম ও টিসি নেওয়ার কারণ',
    build: (v) => ({
      templateId: 'school_tc',
      title: 'ট্রান্সফার সার্টিফিকেট (TC) আবেদন',
      recipientBlock: `বরাবর,\nঅধ্যক্ষ / প্রধান শিক্ষক\n${v.extraField2 || v.officeLocation}।`,
      dateText: v.dateText,
      subject: 'বিষয়: ট্রান্সফার সার্টিফিকেট (ছাড়পত্র) ও প্রশংসাপত্র প্রদানের জন্য আবেদন।',
      bodyParagraphs: [
        'জনাব,',
        `বিনীত নিবেদন এই যে, আমি আপনার স্বনামধন্য প্রতিষ্ঠানের একজন নিয়মিত শিক্ষার্থী। আমার বিবরণ: নাম: ${v.applicantName}, পিতা: ${v.fatherName}, মাতা: ${v.motherName}, ${v.extraField1}। ঠিকানা: ${v.address}।`,
        'পারিবারিক ও পিতার কর্মস্থল পরিবর্তনের কারণে অত্র বিদ্যালয়ে/কলেজে আমার পড়াশোনা চালিয়ে যাওয়া সম্ভব হইতেছে না। প্রতিষ্ঠানের সকল বেতন ও বকেয়া পরিশোধ করা হইয়াছে।',
        'অতএব, আমাকে ট্রান্সফার সার্টিফিকেট (TC) ও প্রশংসাপত্র প্রদান করিয়া অন্যত্র ভর্তির সুযোগ দানে বাধিত করিবেন।',
      ],
      signatureRightLabel: `আপনার একান্ত অনুগত,\n${v.applicantName}\n${v.extraField1}`,
    }),
  },
  {
    id: 'school_leave_guardian',
    category: 'school',
    titleBn: 'শিক্ষার্থীর ছুটির আবেদন ও অভিভাবক সম্মতি',
    subtitle: 'অসুস্থতা বা পারিবারিক কারণে ছুটি ও অভিভাবক প্রত্যয়নপত্র',
    extraLabel1: 'শ্রেণি, রোল ও প্রতিষ্ঠানের নাম',
    extraLabel2: 'ছুটির তারিখ ও কারণ',
    build: (v) => ({
      templateId: 'school_leave_guardian',
      title: 'অগ্রিম / অনুপস্থিতির ছুটির আবেদন',
      recipientBlock: `বরাবর,\nপ্রধান শিক্ষক / শ্রেণি শিক্ষক\n${v.officeLocation}।`,
      dateText: v.dateText,
      subject: 'বিষয়: অসুস্থতা/জরুরি পারিবারিক কারণে ছুটির মঞ্জুরির আবেদন।',
      bodyParagraphs: [
        'জনাব,',
        `সবিনয় নিবেদন এই যে, আমি ${v.applicantName} (${v.extraField1})। আমার ${v.extraField2} কারণে শ্রেণি পাঠদানে উপস্থিত থাকা সম্ভব হইতেছে না / সম্ভব হয় নাই।`,
        'আমি পড়াশোনার ক্ষতি পুষিয়ে নেওয়ার ব্যাপারে সচেষ্ট থাকিব এবং প্রয়োজনে সহপাঠীদের সহযোগিতা নিব।',
        'অতএব, আমাকে উক্ত সময়ের ছুটি মঞ্জুর করিয়া বাধিত করিবেন।',
      ],
      signatureLeftLabel: `অভিভাবকের সম্মতি স্বাক্ষর\n(${v.fatherName})`,
      signatureRightLabel: `বিনীত শিক্ষার্থী,\n${v.applicantName}`,
    }),
  },
  {
    id: 'official_job_cover',
    category: 'official',
    titleBn: 'চাকরির ফরমাল আবেদনপত্র (বাংলা)',
    subtitle: 'বেসরকারি প্রতিষ্ঠান, স্কুল বা এনজিও চাকরির জন্য প্রমিত আবেদন',
    extraLabel1: 'পদের নাম ও বিজ্ঞপ্তির সূত্র',
    extraLabel2: 'শিক্ষাগত যোগ্যতা ও অভিজ্ঞতা',
    build: (v) => ({
      templateId: 'official_job_cover',
      title: 'চাকরির আবেদনপত্র',
      recipientBlock: `বরাবর,\nনিয়োগ কর্তৃপক্ষ / মহাপরিচালক\n${v.officeLocation}।`,
      dateText: v.dateText,
      subject: `বিষয়: "${v.extraField1 || 'অফিস সহকারী / কম্পিউটার অপারেটর'}" পদে চাকরির জন্য আবেদন।`,
      bodyParagraphs: [
        'মহোদয়,',
        `যথাবিহীত সম্মানপূর্বক নিবেদন এই যে, আপনার প্রতিষ্ঠানের প্রকাশিত নিয়োগ বিজ্ঞপ্তি মারফত জানিতে পারিলাম যে, "${v.extraField1}" পদে কিছু সংখ্যক যোগ্য লোক নিয়োগ দেওয়া হইবে। আমি উক্ত পদের একজন আগ্রহী প্রার্থী।`,
        `আমার ব্যক্তিগত পরিচিতি ও যোগ্যতা: নাম: ${v.applicantName}, পিতা: ${v.fatherName}, মাতা: ${v.motherName}, NID: ${v.nidNo}, ঠিকানা: ${v.address}। শিক্ষাগত যোগ্যতা ও অভিজ্ঞতা: ${v.extraField2}।`,
        'সংযুক্ত জীবনবৃত্তান্ত (CV) ও সনদসমূহের আলোকে আমাকে উক্ত পদে নিয়োগ দানে বাধিত করিবেন।',
      ],
      signatureRightLabel: `বিনীত নিবেদক,\n${v.applicantName}\nমোবাইল: ${v.phone}`,
    }),
  },
  {
    id: 'official_experience',
    category: 'official',
    titleBn: 'অভিজ্ঞতা ও কর্মসংস্থান প্রত্যয়নপত্র',
    subtitle: 'Experience / Salary / Employment Certificate (To Whom It May Concern)',
    extraLabel1: 'প্রতিষ্ঠানের নাম ও পদবি',
    extraLabel2: 'কর্মকাল (তারিখ হতে তারিখ)',
    build: (v) => ({
      templateId: 'official_experience',
      title: 'অভিজ্ঞতা প্রত্যয়নপত্র',
      headerBanner: 'প্রত্যয়নপত্র / EXPERIENCE CERTIFICATE',
      recipientBlock: `প্রতিষ্ঠান: ${v.extraField1 || v.officeLocation}`,
      dateText: v.dateText,
      subject: 'সংশ্লিষ্ট সকলের অবগতির জন্য প্রত্যয়ন করা যাইতেছে যে,',
      bodyParagraphs: [
        `জনাব ${v.applicantName}, পিতা: ${v.fatherName}, জাতীয় পরিচয়পত্র নং: ${v.nidNo}, ঠিকানা: ${v.address} — অত্র প্রতিষ্ঠানে "${v.extraField1}" হিসাবে ${v.extraField2} পর্যন্ত অত্যন্ত নিষ্ঠা, সততা ও দক্ষতার সহিত দায়িত্ব পালন করিয়াছেন।`,
        'কর্মকালীন সময়ে তাঁহার আচার-ব্যবহার, সময়ানুবর্তিতা ও পেশাগত কর্মদক্ষতা প্রশংসনীয় ছিল। তাঁহার বিরুদ্ধে প্রতিষ্ঠানের কোনো শৃঙ্খলাভঙ্গ বা আর্থিক অনিয়মের অভিযোগ নাই।',
        'আমি তাঁহার কর্মজীবনের সর্বাঙ্গীণ উন্নতি ও উজ্জ্বল ভবিষ্যৎ কামনা করিতেছি।',
      ],
      signatureRightLabel: `কর্তৃপক্ষের স্বাক্ষর ও সিল\n${v.officeLocation}`,
    }),
  },
];

const CATEGORY_TABS: Array<{ key: DocTemplateCategory; label: string }> = [
  { key: 'all', label: 'সকল টেমপ্লেট (12)' },
  { key: 'land', label: 'জমি ও দলিল' },
  { key: 'up', label: 'ইউনিয়ন পরিষদ' },
  { key: 'affidavit', label: 'হলফনামা ও জিডি' },
  { key: 'school', label: 'স্কুল-কলেজ' },
  { key: 'official', label: 'অফিসিয়াল চিঠি' },
];

export const ReadyDocTemplatesModule: React.FC<ReadyDocTemplatesModuleProps> = ({
  customerProfiles,
  onTriggerPrint,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<DocTemplateCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(DOC_TEMPLATES[0].id);
  const [vars, setVars] = useState<DocTemplateVars>(DEFAULT_VARS);
  const [stampGapMm, setStampGapMm] = useState<number>(0);
  const [fontFamily, setFontFamily] = useState<'bengali' | 'serif'>('bengali');
  const [customOverrides, setCustomOverrides] = useState<{
    recipientBlock?: string;
    subject?: string;
    bodyText?: string;
  }>({});
  const [exportingPdf, setExportingPdf] = useState(false);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DOC_TEMPLATES.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.titleBn.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, searchQuery]);

  const activeTemplate = useMemo(
    () => DOC_TEMPLATES.find((t) => t.id === selectedId) || DOC_TEMPLATES[0],
    [selectedId]
  );

  const handleSelectTemplate = (tpl: ReadyDocTemplateDef) => {
    setSelectedId(tpl.id);
    setStampGapMm(tpl.defaultStampGapMm ?? 0);
    setCustomOverrides({});
  };

  const handleLoadCustomerProfile = (profileId: string) => {
    const prof = customerProfiles.find((p) => p.id === profileId);
    if (!prof) return;
    setVars((prev) => ({
      ...prev,
      applicantName: prof.fullName || prev.applicantName,
      fatherName: prof.fatherName || prev.fatherName,
      motherName: prof.motherName || prev.motherName,
      nidNo: prof.nidNo || prev.nidNo,
      phone: prof.phone || prev.phone,
      address: prof.address || prev.address,
    }));
  };

  const builtDoc: ReadyDocPrintData = useMemo(() => {
    const base = activeTemplate.build(vars);
    const bodyParagraphs =
      customOverrides.bodyText !== undefined
        ? customOverrides.bodyText.split('\n\n').filter((p) => p.trim().length > 0)
        : base.bodyParagraphs;

    return {
      ...base,
      recipientBlock: customOverrides.recipientBlock ?? base.recipientBlock,
      subject: customOverrides.subject ?? base.subject,
      bodyParagraphs,
      stampPaperTopGapMm: stampGapMm,
      fontFamily,
    };
  }, [activeTemplate, vars, customOverrides, stampGapMm, fontFamily]);

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportReadyDocToA4Pdf(builtDoc);
      logSilentActivity({
        category: 'export_download',
        moduleId: 'doctemplates',
        moduleName: 'Doc & Form Templates',
        section: activeTemplate.category,
        actionTitle: `Exported PDF: ${activeTemplate.titleBn}`,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Ready-Made Document &amp; Form Templates
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            রেডিমেড কাগজপত্র ও ফর্ম · জমি/নামজারি, ইউনিয়ন সনদ, হলফনামা, জিডি, স্কুল টিসি ও চিঠি — লাইভ এডিট ও সরাসরি প্রিন্ট/PDF
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="টেমপ্লেট খুঁজুন..."
              className="rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Category Filter Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORY_TABS.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setCategoryFilter(cat.key)}
            className={`studio-btn rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              categoryFilter === cat.key
                ? 'border-[#0F4C81] bg-[#0F4C81] text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Template Grid Selector */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {filteredTemplates.map((tpl) => {
          const isSelected = tpl.id === activeTemplate.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleSelectTemplate(tpl)}
              className={`studio-card flex items-start gap-2.5 rounded-xl border p-3 text-left cursor-pointer ${
                isSelected
                  ? 'border-[#0F4C81] bg-[#0F4C81]/5 ring-1 ring-[#0F4C81]/30 dark:border-[#F4B400] dark:bg-[#F4B400]/10'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  isSelected
                    ? 'bg-[#0F4C81] text-[#F4B400]'
                    : 'bg-slate-100 text-[#0F4C81] dark:bg-slate-800 dark:text-[#F4B400]'
                }`}
              >
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {tpl.titleBn}
                </div>
                <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  {tpl.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Split Editor (Left 5) & Live A4 Preview (Right 7) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              ফর্মের তথ্য পূরণ ও এডিট করুন
            </h3>
            <button
              type="button"
              onClick={() => {
                setVars(DEFAULT_VARS);
                setCustomOverrides({});
                setStampGapMm(activeTemplate.defaultStampGapMm ?? 0);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          {customerProfiles.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/50">
              <Users className="h-3.5 w-3.5 shrink-0 text-[#0F4C81] dark:text-[#F4B400]" />
              <select
                defaultValue=""
                onChange={(e) => handleLoadCustomerProfile(e.target.value)}
                className="w-full bg-transparent text-xs font-medium text-slate-700 focus:outline-none dark:text-slate-200"
              >
                <option value="">সেভ করা কাস্টমার ডাটা থেকে অটো-ফিল...</option>
                {customerProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} {p.nidNo ? `(${p.nidNo})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                আবেদনকারী / ১ম পক্ষের নাম
              </label>
              <input
                type="text"
                value={vars.applicantName}
                onChange={(e) => setVars((v) => ({ ...v, applicantName: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                পিতার নাম
              </label>
              <input
                type="text"
                value={vars.fatherName}
                onChange={(e) => setVars((v) => ({ ...v, fatherName: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                মাতার নাম
              </label>
              <input
                type="text"
                value={vars.motherName}
                onChange={(e) => setVars((v) => ({ ...v, motherName: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                এনআইডি / জন্ম সনদ নং
              </label>
              <input
                type="text"
                value={vars.nidNo}
                onChange={(e) => setVars((v) => ({ ...v, nidNo: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                মোবাইল নম্বর
              </label>
              <input
                type="text"
                value={vars.phone}
                onChange={(e) => setVars((v) => ({ ...v, phone: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                তারিখ
              </label>
              <input
                type="text"
                value={vars.dateText}
                onChange={(e) => setVars((v) => ({ ...v, dateText: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                ঠিকানা (গ্রাম, ডাকঘর, উপজেলা, জেলা)
              </label>
              <input
                type="text"
                value={vars.address}
                onChange={(e) => setVars((v) => ({ ...v, address: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                প্রাপক দপ্তর / উপজেলা / জেলা
              </label>
              <input
                type="text"
                value={vars.officeLocation}
                onChange={(e) => setVars((v) => ({ ...v, officeLocation: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            {activeTemplate.extraLabel1 && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {activeTemplate.extraLabel1}
                </label>
                <input
                  type="text"
                  value={vars.extraField1}
                  onChange={(e) => setVars((v) => ({ ...v, extraField1: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
            {activeTemplate.extraLabel2 && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {activeTemplate.extraLabel2}
                </label>
                <input
                  type="text"
                  value={vars.extraField2}
                  onChange={(e) => setVars((v) => ({ ...v, extraField2: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
          </div>

          {/* Direct Body / Stamp Top Margin Customization */}
          <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                Stamp Paper Top Gap: <span className="font-mono">{stampGapMm}mm</span>
              </span>
              <div className="flex items-center gap-1">
                {[0, 45, 70].map((mm) => (
                  <button
                    key={mm}
                    type="button"
                    onClick={() => setStampGapMm(mm)}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold cursor-pointer ${
                      stampGapMm === mm
                        ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {mm === 0 ? 'Plain A4' : `${mm}mm Stamp`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                বিষয় (কাস্টম এডিট)
              </label>
              <input
                type="text"
                value={builtDoc.subject}
                onChange={(e) =>
                  setCustomOverrides((prev) => ({ ...prev, subject: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                মূল বিবরণ / আবেদন টেক্সট (সরাসরি পরিবর্তনযোগ্য)
              </label>
              <textarea
                rows={6}
                value={builtDoc.bodyParagraphs.join('\n\n')}
                onChange={(e) =>
                  setCustomOverrides((prev) => ({ ...prev, bodyText: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Right Live A4 Preview + Export */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Live A4 Preview · {activeTemplate.titleBn}
              </span>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value as 'bengali' | 'serif')}
                className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="bengali">Noto Sans Bengali</option>
                <option value="serif">Noto Serif Bengali</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => void handleDownloadPdf()}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#0F4C81] bg-[#0F4C81]/10 px-3.5 py-2 text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81]/20 disabled:opacity-60 dark:border-[#F4B400] dark:bg-[#F4B400]/15 dark:text-[#F4B400] cursor-pointer whitespace-nowrap"
              >
                {exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                {exportingPdf ? 'Creating PDF...' : 'Download A4 PDF'}
              </button>

              <button
                type="button"
                onClick={() =>
                  onTriggerPrint({
                    type: 'ready-doc-html',
                    doc: builtDoc,
                  })
                }
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5 text-[#F4B400]" />
                Direct Print A4
              </button>
            </div>
          </div>

          <div className="overflow-auto rounded-lg border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="mx-auto max-w-[794px] rounded border border-slate-300 bg-white shadow-sm">
              <ReadyDocPrintableSheet doc={builtDoc} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
