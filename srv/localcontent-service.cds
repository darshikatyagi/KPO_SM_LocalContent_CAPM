using kpo.lc.report as lc from '../db/schema';

service LCService {
    entity LocalContentHeader_T         as
        projection on lc.LocalContentHeader_T {
            *,
            status.statusText as statusDesc
        };

    entity PurchasedGoodsWorksService_T as projection on lc.PurchasedGoodsWorksService_T;
    entity LCCalculation_T              as projection on lc.LCCalculation_T;
    entity KPOEmployeesWKO_T            as projection on lc.KPOEmployeesWKO_T;
    entity ROKCitizen_T                 as projection on lc.ROKCitizen_T;
    entity ContractorEmployees_T        as projection on lc.ContractorEmployees_T;
    action contractEmployeesAdobeForm(localContentID: String)      returns LargeString;
    action rokCitizenAdobeForm(localContentID: String)             returns LargeString;
    action employeesInvolvedInWKOAdobeForm(localContentID: String) returns LargeString;
    action lcCalculationAdobeForm(localContentID: String)          returns LargeString;
    action purchaseGWSAdobeForm(localContentID: String)            returns LargeString;
}

annotate LCService.LocalContentHeader_T with @(UI: {

    SelectionFields: [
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
    reportingYear    @title: 'Reporting Year';
    statusDesc       @title: 'Status';
};
