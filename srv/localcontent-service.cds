using kpo.lc.report as lc from '../db/schema';

service LCService {
    @cds.redirection.target
    entity LocalContentHeader_T         as
        projection on lc.LocalContentHeader_T {
            *,
            status.statusText as statusDesc
        };

    entity LocalContentHeader           as select from lc.LocalContentHeader_T;
    entity PurchasedGoodsWorksService_T as projection on lc.PurchasedGoodsWorksService_T;
    entity LCCalculation_T              as projection on lc.LCCalculation_T;
    entity KPOEmployeesWKO_T            as projection on lc.KPOEmployeesWKO_T;
    entity ROKCitizen_T                 as projection on lc.ROKCitizen_T;
    entity ContractorEmployees_T        as projection on lc.ContractorEmployees_T;
    entity LocalContentAttachment_T     as projection on lc.LocalContentAttachment_T;
    entity LocalContentInvoiceDetails_T as projection on lc.LocalContentInvoiceDetails_T;
    entity GwsCode_T                    as projection on lc.GwsCode_T;
    entity LegalEntity_T                as projection on lc.LegalEntity_T;
    entity UOM_T                        as projection on lc.UOM_T;
    action contractEmployeesAdobeForm(localContentID: String)      returns LargeString;
    action rokCitizenAdobeForm(localContentID: String)             returns LargeString;
    action employeesInvolvedInWKOAdobeForm(localContentID: String) returns LargeString;
    action lcCalculationAdobeForm(localContentID: String)          returns LargeString;
    action purchaseGWSAdobeForm(localContentID: String)            returns LargeString;
    action TriggerWorkflow(localContentID: String)                 returns String;
    action getManualTriggerData(quarter: String, year: String)     returns LargeString;
    action securityAction()                                        returns String;

    entity OpenTextDocumentSet {
        key folderName : String;
            operation  : String;
            fileName   : String;
            version    : String;
            content    : LargeString;
    }
}

annotate LCService.LocalContentHeader_T with @(UI: {

    SelectionFields: [
        ID,
        contractNumber,
        supplierName

    ],
    LineItem       : [
        {
            Value: ID,
            Label: 'ID'
        },
        {
            Value: contractNumber,
            Label: 'Contract Number'
        },
        {
            Value: supplierName,
            Label: 'Company Name'
        },
        {

            Value: statusDesc,
            Label: 'Status'
        },
        {
            Value: reportingQuarter,
            Label: 'Reporting Quarter'
        },
        {
            Value: reportingYear,
            Label: 'Reporting Year'
        }
    ]

});


annotate LCService.LocalContentHeader_T with {
    contractNumber   @title: 'Contract Number';
    supplierName     @title: 'Company Name';
    reportingQuarter @title: 'Reporting Quarter';
    statusDesc       @title: 'Status';
};
