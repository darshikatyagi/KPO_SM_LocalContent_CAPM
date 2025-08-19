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
}

annotate LCService.LocalContentHeader_T with @(UI: {

    SelectionFields: [
        contractNumber,
        companyName

    ],
    LineItem       : [
        {
            Value: contractNumber,
            Label: 'Contract Number'
        },
        {
            Value: companyName,
            Label: 'Company Name'
        },
        {

            Value: statusDesc,
            Label: 'Status'
        },
        {
            Value: reportingPeriod,
            Label: 'Reporting Period'
        }
    ]

});


annotate LCService.LocalContentHeader_T with {
    contractNumber  @title: 'Contract Number';
    companyName     @title: 'Company Name';
    reportingPeriod @title: 'Reporting Period';
    statusDesc      @title: 'Status';
};
