namespace kpo.lc.report;

using {
  cuid,
  managed
} from '@sap/cds/common';

entity LocalContentHeader_T : managed {
  key ID                   : String(100);
      contractNumber       : String(50);
      contractDescription  : String;
      supplierId           : String(100);
      supplierName         : String(100);
      reportingYear        : String(20);
      reportingQuarter     : String(20);
      supplierEmail        : String;
      invoiceId            : String;
      invoiceAmount        : String;
      contractSubject      : String;
      contractAwardDate    : Date;
      contractExpireDate   : Date;
      purchaseType         : String;
      bin                  : String;
      address              : String;
      totalContractValue   : String;
      currencyExchangeRate : String;
      status               : Association to Status_T;
      purchasedGWS         : Composition of many PurchasedGoodsWorksService_T
                               on purchasedGWS.parentKey = $self;
      lcCalculation        : Composition of many LCCalculation_T
                               on lcCalculation.parentKey = $self;
      rokCitizen           : Composition of many ROKCitizen_T
                               on rokCitizen.parentKey = $self;
      contractorEmployees  : Composition of many ContractorEmployees_T
                               on contractorEmployees.parentKey = $self;
      kpoEmployeesWKO      : Composition of many KPOEmployeesWKO_T
                               on kpoEmployeesWKO.parentKey = $self;
      attachments          : Composition of many LocalContentAttachment_T
                               on attachments.Parentkey = $self;
      invoiceDetails       : Composition of many LocalContentInvoiceDetails_T
                               on invoiceDetails.Parentkey = $self;
}

entity PurchasedGoodsWorksService_T : cuid, managed {
  key parentKey                : Association to one LocalContentHeader_T;
      purchaseCode             : String(50);
      contractNumber           : String(50);
      purchaseMethod           : String(100);
      contractSubject          : String(255); // Procurement item code
      contractAwardDate        : Date;
      contractExpiryDate       : Date;
      totalContractValue       : Decimal(15, 3); // thousand tenge, no VAT
      supplierEntityForm       : String(255); // Organizational/legal entity form
      countryOfResidency       : String(100);
      supplierName             : String(255); // Goods, works, services supplier name
      supplierBIN_IIN          : String(20);
      supplierAddress          : String(255); // Physical/actual location
      gwsCode                  : String(50); // Code as per SCP
      gwsDescription           : String(500); // Name and brief/additional description
      unitMeasureCode          : String(50);
      procurementScopeVolume   : Decimal(15, 3);
      actualProcurementAmount  : Decimal(15, 3); // excluding VAT, thousand tenge
      stateRegActNumber        : String(100); // Registration number of State Registration Act
      localManufacturerBIN_IIN : String(20);
      ctKzCertificateNo        : String(50);
      ctKzCertificateDate      : Date;
      localContentGoods        : Decimal(5, 2); // percentage %
      localContentServices     : Decimal(5, 2); // percentage %
      comment                  : String;
}

entity LCCalculation_T : cuid, managed {
  key parentKey               : Association to one LocalContentHeader_T;
      contractName            : String(255);
      goodsWorksServiceName   : String(500); // Name of goods, works and services
      unit                    : String(50);
      purchaseVolumePhysical  : Decimal(15, 3); // Volume of purchase in physical terms
      actualPurchaseValue     : Decimal(15, 3); // Excluding VAT in thousand tenge
      mi                      : Decimal(15, 3);
      rj                      : Decimal(15, 3);
      localContentValue       : Decimal(15, 3); // Local content, in thousand tenge
      localContentServicePerc : Decimal(5, 2); // Local content in work (service) %
      manufacturerName        : String(255); // Name of manufacturer with ST-KZ
      manufacturerBIN_IIN     : String(20); // IIN/BIN of manufacturer
      stKzCertificateNo       : String(50);
      stKzCertificateDate     : Date;
      gwsCodeSkp              : String(50); // GWS code according to SKP
      manufacturerRegion      : String(100); // Region of manufacturer with CT-KZ
      comment                 : String;
}

entity ROKCitizen_T : cuid, managed {
  key parentKey                   : Association to one LocalContentHeader_T;
      companyName                 : String;
      reportingPeriod             : Date;
      totalPayrollPercent         : Decimal(5, 2);
      kazakhCitizenPayrollPercent : Decimal(5, 2);
      comment                     : String;
}

entity ContractorEmployees_T : cuid, managed {
  key parentKey           : Association to one LocalContentHeader_T;
      contractorName      : String(255);
      totalEmployees      : String; // Total number of employees (whole legal entity)
      rokCitizenEmployees : String; // Number of employees - RoK citizens (whole legal entity)
      foreignEmployees    : String; // Number of employees - Foreign Employees (whole legal entity)
      comment             : String;
}

entity KPOEmployeesWKO_T : cuid, managed {
  key parentKey              : Association to one LocalContentHeader_T;
      contractorName         : String(255);
      totalEmployees         : Integer; // Total number of employees (whole legal entity)
      rokCitizenEmployeesWKO : Integer; // Citizens of RoK in KPO activities in WKO
      foreignEmployeesWKO    : Integer; // Foreign employees in KPO activities in WKO
      comment                : String;
}

entity Status_T {
  key ID         : String;
      statusText : String;
}


entity LCSequence {
  key quarterYear : String(10); // e.g. "032025"
      lastNumber  : Integer;
}

entity LocalContentAttachment_T : cuid, managed {
  key Parentkey : Association to one LocalContentHeader_T;
      fileName  : String;
      fileType  : String;
}

entity LocalContentInvoiceDetails_T : cuid, managed {
  key Parentkey           : Association to one LocalContentHeader_T;
      invoiceNumber       : String;
      paperInvoiceNumber  : String;
      postedInvoiceAmount : String;
}

entity GwsCode_T {
  key Id             : String;
      GwsCode        : String;
      GwsDescription : String;
}


entity LegalEntity_T {
  key Id   : String;
      Code : String;
      Desc : String;
}

entity UOM_T {
  key Id   : String;
      Code : String;
      Desc : String;
}
