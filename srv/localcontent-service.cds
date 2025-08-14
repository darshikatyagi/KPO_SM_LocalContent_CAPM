using kpo.lc.report as lc from '../db/schema';

service LCService {
    entity LocalContentHeader_T as
        projection on lc.LocalContentHeader_T {
            *,
            status.statusText as statusDesc
        };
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
