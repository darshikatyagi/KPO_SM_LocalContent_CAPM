
const cds = require('@sap/cds');
const { LCSequence } = cds.entities('kpo.lc.report');
const { getDestination } = require("@sap-cloud-sdk/connectivity");
const { executeHttpRequest } = require("@sap-cloud-sdk/http-client");

module.exports = async srv => {



  /**
   * Modify request to generate Cost Estimate Number before creating Cost Estimate
   */
  srv.before("CREATE", "LocalContentHeader_T", async (req) => {
    const sNextSequence = await generateNextSequence(LCSequence);
    req.data.ID = sNextSequence;
    req.data.status_ID = '1';

    // return req;
  });
  srv.on("contractEmployeesAdobeForm", async (req) => {
    let { localContentID } = req.data;
    let { LocalContentHeader_T, ContractorEmployees_T } = srv.entities;

    const localContentHeaderData = await cds.run(
      SELECT.from(LocalContentHeader_T).where({ ID: localContentID })
    );
    const contractEmployeeData = await cds.run(
      SELECT.from(ContractorEmployees_T).where({ parentKey_ID: localContentID })
    );
    console.log("Header Data", localContentHeaderData);
    console.log("Contract Employees Data", contractEmployeeData);

    try {
      const remoteDestination = await getDestination({ destinationName: "Adobe_Form_Dest" });
      if (!remoteDestination) {
        console.error("Adobe form destination not found");
        throw new Error("Adobe form destination not found");
      }

      // Employee items XML
      let itemsXml = contractEmployeeData.map(emp => {
        return `
         <Item>
            <totalEmployees>${emp.totalEmployees || ""}</totalEmployees>
            <rokCitizenEmployees>${emp.rokCitizenEmployees || ""}</rokCitizenEmployees>
         </Item>`;
      }).join("");

      let header = localContentHeaderData[0] || {};

      // Final XML with header + items
      let finalXml = `<?xml version="1.0" encoding="UTF-8"?>
<form1>
   <Table1>
      <HeaderRow/>
      <contractorEmployees>
        ${itemsXml}
      </contractorEmployees>
   </Table1>
   <ID>${header.ID || ""}</ID>
   <contractNumber>${header.contractNumber || ""}</contractNumber>
   <contractDescription>${header.contractDescription || ""}</contractDescription>
   <supplierName>${header.supplierName || ""}</supplierName>
   <reportingPeriod>${header.reportingPeriod || ""}</reportingPeriod>
</form1>`;

      let xmlBase64 = Buffer.from(finalXml, "utf-8").toString("base64");

      // Payload
      const payload = {
        "xdpTemplate": process.env.xdpTemplateContractEmployees,
        "xmlData": xmlBase64,
        "formType": "print",
        "formLocale": "en_US",
        "taggedPdf": 1,
        "embedFont": 0,
        "changeNotAllowed": false,
        "printNotAllowed": false
      };

      // POST request
      const sURL = "/v1/adsRender/pdf";
      const response = await executeHttpRequest(remoteDestination, {
        method: "POST",
        url: sURL,
        headers: { "Content-Type": "application/json" },
        data: payload
      });

      const documentsData = response.data;
      console.log("File Data", documentsData);

      return documentsData.fileContent;
    } catch (err) {
      console.error("Error while calling Adobe Form service:", err);
      return req.error(500, "Failed to generate Adobe form");
    }
  });

  srv.on("rokCitizenAdobeForm", async (req) => {
    let { localContentID } = req.data;
    let { LocalContentHeader_T, ROKCitizen_T } = srv.entities;

    const localContentHeaderData = await cds.run(
      SELECT.from(LocalContentHeader_T).where({ ID: localContentID })
    );
    const rokCitizenEmployeeData = await cds.run(
      SELECT.from(ROKCitizen_T).where({ parentKey_ID: localContentID })
    );
    console.log("Header Data", localContentHeaderData);
    console.log("RoK Citizen Employees Data", rokCitizenEmployeeData);

    try {
      const remoteDestination = await getDestination({ destinationName: "Adobe_Form_Dest" });
      if (!remoteDestination) {
        console.error("Adobe form destination not found");
        throw new Error("Adobe form destination not found");
      }

      // Employee items XML
      let itemsXml = rokCitizenEmployeeData.map(emp => {
        return `
         <Item>
            <totalPayrollPercent>${emp.totalPayrollPercent || ""}</totalPayrollPercent>
            <kazakhCitizenPayrollPercent>${emp.kazakhCitizenPayrollPercent || ""}</kazakhCitizenPayrollPercent>
         </Item>`;
      }).join("");

      let header = localContentHeaderData[0] || {};

      // Final XML with header + items
      let finalXml = `<?xml version="1.0" encoding="UTF-8"?>
<form1>
   <Table1>
      <HeaderRow/>
      <rokCitizen>
        ${itemsXml}
      </rokCitizen>
   </Table1>
   <ID>${header.ID || ""}</ID>
   <contractNumber>${header.contractNumber || ""}</contractNumber>
   <contractDescription>${header.contractDescription || ""}</contractDescription>
   <supplierName>${header.supplierName || ""}</supplierName>
   <reportingPeriod>${header.reportingPeriod || ""}</reportingPeriod>
</form1>`;

      let xmlBase64 = Buffer.from(finalXml, "utf-8").toString("base64");

      // Payload
      const payload = {
        "xdpTemplate": process.env.xdpTemplateRoKCitizen,
        "xmlData": xmlBase64,
        "formType": "print",
        "formLocale": "en_US",
        "taggedPdf": 1,
        "embedFont": 0,
        "changeNotAllowed": false,
        "printNotAllowed": false
      };

      // POST request
      const sURL = "/v1/adsRender/pdf";
      const response = await executeHttpRequest(remoteDestination, {
        method: "POST",
        url: sURL,
        headers: { "Content-Type": "application/json" },
        data: payload
      });

      const documentsData = response.data;
      console.log("File Data", documentsData);

      return documentsData.fileContent;
    } catch (err) {
      console.error("Error while calling Adobe Form service:", err);
      return req.error(500, "Failed to generate Adobe form");
    }
  });
  srv.on("employeesInvolvedInWKOAdobeForm", async (req) => {
    let { localContentID } = req.data;
    let { LocalContentHeader_T, KPOEmployeesWKO_T } = srv.entities;

    const localContentHeaderData = await cds.run(
      SELECT.from(LocalContentHeader_T).where({ ID: localContentID })
    );
    const kpoEmployeesWKOData = await cds.run(
      SELECT.from(KPOEmployeesWKO_T).where({ parentKey_ID: localContentID })
    );
    console.log("Employees Data", kpoEmployeesWKOData);

    try {
      const remoteDestination = await getDestination({ destinationName: "Adobe_Form_Dest" });
      if (!remoteDestination) {
        console.error("Adobe form destination not found");
        throw new Error("Adobe form destination not found");
      }

      // Employee items XML
      let itemsXml = kpoEmployeesWKOData.map(emp => {
        return `
         <item>
            <contractorName>${emp.contractorName || ""}</contractorName>
            <totalEmployees>${emp.totalEmployees || ""}</totalEmployees>
            <rokCitizenEmployeesWKO>${emp.rokCitizenEmployeesWKO || ""}</rokCitizenEmployeesWKO>
            <foreignEmployeesWKO>${emp.foreignEmployeesWKO || ""}</foreignEmployeesWKO>
         </item>`;
      }).join("");

      let header = localContentHeaderData[0] || {};

      // Final XML with header + items
      let finalXml = `<?xml version="1.0" encoding="UTF-8"?>
<form1>
   <Table1>
      <HeaderRow/>
      <employeesInvolvedInWKO>
        ${itemsXml}
      </employeesInvolvedInWKO>
   </Table1>
   <ID>${header.ID || ""}</ID>
   <contractNumber>${header.contractNumber || ""}</contractNumber>
   <contractDescription>${header.contractDescription || ""}</contractDescription>
   <supplierName>${header.supplierName || ""}</supplierName>
   <reportingPeriod>${header.reportingPeriod || ""}</reportingPeriod>
</form1>`;

      let xmlBase64 = Buffer.from(finalXml, "utf-8").toString("base64");

      // Payload
      const payload = {
        "xdpTemplate": process.env.xdpTemplateEmployeesInvolvedInWKO,
        "xmlData": xmlBase64,
        "formType": "print",
        "formLocale": "en_US",
        "taggedPdf": 1,
        "embedFont": 0,
        "changeNotAllowed": false,
        "printNotAllowed": false
      };

      // POST request
      const sURL = "/v1/adsRender/pdf";
      const response = await executeHttpRequest(remoteDestination, {
        method: "POST",
        url: sURL,
        headers: { "Content-Type": "application/json" },
        data: payload
      });

      const documentsData = response.data;
      console.log("File Data", documentsData);

      return documentsData.fileContent;
    } catch (err) {
      console.error("Error while calling Adobe Form service:", err);
      return req.error(500, "Failed to generate Adobe form");
    }
  });
  srv.on("purchaseGWSAdobeForm", async (req) => {
    let { localContentID } = req.data;
    let { LocalContentHeader_T, PurchasedGoodsWorksService_T } = srv.entities;

    const localContentHeaderData = await cds.run(
      SELECT.from(LocalContentHeader_T).where({ ID: localContentID })
    );
    const purchasedGWSData = await cds.run(
      SELECT.from(PurchasedGoodsWorksService_T).where({ parentKey_ID: localContentID })
    );

    try {
      const remoteDestination = await getDestination({ destinationName: "Adobe_Form_Dest" });
      if (!remoteDestination) {
        console.error("Adobe form destination not found");
        throw new Error("Adobe form destination not found");
      }

      // Employee items XML
      let itemsXml = purchasedGWSData.map(emp => {
        return `
         <item>
            <purchaseCode>${emp.purchaseCode || ""}</purchaseCode>
<purchaseMethod>${emp.purchaseMethod || ""}</purchaseMethod>
<contractNumber>${emp.contractNumber || ""}</contractNumber>
<contractSubject>${emp.contractSubject || ""}</contractSubject>
<contractAwardDate>${emp.contractAwardDate || ""}</contractAwardDate>
<contractExpiryDate>${emp.contractExpiryDate || ""}</contractExpiryDate>
<totalContractValue>${emp.totalContractValue || ""}</totalContractValue>
<supplierEntityForm>${emp.supplierEntityForm || ""}</supplierEntityForm>
<countryOfResidency>${emp.countryOfResidency || ""}</countryOfResidency>
<supplierName>${emp.supplierName || ""}</supplierName>
<supplierBIN_IIN>${emp.supplierBIN_IIN || ""}</supplierBIN_IIN>
<supplierAddress>${emp.supplierAddress || ""}</supplierAddress>
<gwsCode>${emp.gwsCode || ""}</gwsCode>
<gwsDescription>${emp.gwsDescription || ""}</gwsDescription>
<unitMeasureCode>${emp.unitMeasureCode || ""}</unitMeasureCode>
<procurementScopeVolume>${emp.procurementScopeVolume || ""}</procurementScopeVolume>
<actualProcurementAmount>${emp.actualProcurementAmount || ""}</actualProcurementAmount>
<stateRegActNumber>${emp.stateRegActNumber || ""}</stateRegActNumber>
<localManufacturerBIN_IIN>${emp.localManufacturerBIN_IIN || ""}</localManufacturerBIN_IIN>
<ctKzCertificateNo>${emp.ctKzCertificateNo || ""}</ctKzCertificateNo>
<ctKzCertificateDate>${emp.ctKzCertificateDate || ""}</ctKzCertificateDate>
<localContentGoods>${emp.localContentGoods || ""}</localContentGoods>
<localContentServices>${emp.localContentServices || ""}</localContentServices>

         </item>`;
      }).join("");

      let header = localContentHeaderData[0] || {};

      // Final XML with header + items
      let finalXml = `<?xml version="1.0" encoding="UTF-8"?>
<form1>
   <Table1>
      <HeaderRow/>
      <purchaseGWS>
        ${itemsXml}
      </purchaseGWS>
   </Table1>
   <ID>${header.ID || ""}</ID>
   <contractNumber>${header.contractNumber || ""}</contractNumber>
   <contractDescription>${header.contractDescription || ""}</contractDescription>
   <supplierName>${header.supplierName || ""}</supplierName>
   <reportingPeriod>${header.reportingPeriod || ""}</reportingPeriod>
</form1>`;

      let xmlBase64 = Buffer.from(finalXml, "utf-8").toString("base64");

      // Payload
      const payload = {
        "xdpTemplate": process.env.xdpTemplatePurchasedGWS,
        "xmlData": xmlBase64,
        "formType": "print",
        "formLocale": "en_US",
        "taggedPdf": 1,
        "embedFont": 0,
        "changeNotAllowed": false,
        "printNotAllowed": false
      };

      // POST request
      const sURL = "/v1/adsRender/pdf";
      const response = await executeHttpRequest(remoteDestination, {
        method: "POST",
        url: sURL,
        headers: { "Content-Type": "application/json" },
        data: payload
      });

      const documentsData = response.data;
      console.log("File Data", documentsData);

      return documentsData.fileContent;
    } catch (err) {
      console.error("Error while calling Adobe Form service:", err);
      return req.error(500, "Failed to generate Adobe form");
    }
  });
  srv.on("lcCalculationAdobeForm", async (req) => {
    let { localContentID } = req.data;
    let { LocalContentHeader_T, LCCalculation_T } = srv.entities;

    const localContentHeaderData = await cds.run(
      SELECT.from(LocalContentHeader_T).where({ ID: localContentID })
    );
    const lcCalculationData = await cds.run(
      SELECT.from(LCCalculation_T).where({ parentKey_ID: localContentID })
    );

    try {
      const remoteDestination = await getDestination({ destinationName: "Adobe_Form_Dest" });
      if (!remoteDestination) {
        console.error("Adobe form destination not found");
        throw new Error("Adobe form destination not found");
      }

      // Employee items XML
      let itemsXml = lcCalculationData.map(emp => {
        return `
         <item>
            <contractName>${emp.contractName || ""}</contractName>
<goodsWorksServiceName>${emp.goodsWorksServiceName || ""}</goodsWorksServiceName>
<unit>${emp.unit || ""}</unit>
<purchaseVolumePhysical>${emp.purchaseVolumePhysical || ""}</purchaseVolumePhysical>
<actualPurchaseValue>${emp.actualPurchaseValue || ""}</actualPurchaseValue>
<mi>${emp.mi || ""}</mi>
<rj>${emp.rj || ""}</rj>
<localContentValue>${emp.localContentValue || ""}</localContentValue>
<manufacturerName>${emp.manufacturerName || ""}</manufacturerName>
<manufacturerBIN_IIN>${emp.manufacturerBIN_IIN || ""}</manufacturerBIN_IIN>
<stKzCertificateNo>${emp.stKzCertificateNo || ""}</stKzCertificateNo>
<stKzCertificateDate>${emp.stKzCertificateDate || ""}</stKzCertificateDate>
<gwsCodeSkp>${emp.gwsCodeSkp || ""}</gwsCodeSkp>
<manufacturerRegion>${emp.manufacturerRegion || ""}</manufacturerRegion>

         </item>`;
      }).join("");

      let header = localContentHeaderData[0] || {};

      // Final XML with header + items
      let finalXml = `<?xml version="1.0" encoding="UTF-8"?>
<form1>
   <Table1>
      <HeaderRow/>
      <localContent>
        ${itemsXml}
      </localContent>
   </Table1>
   <ID>${header.ID || ""}</ID>
   <contractNumber>${header.contractNumber || ""}</contractNumber>
   <contractDescription>${header.contractDescription || ""}</contractDescription>
   <supplierName>${header.supplierName || ""}</supplierName>
   <reportingPeriod>${header.reportingPeriod || ""}</reportingPeriod>
</form1>`;

      let xmlBase64 = Buffer.from(finalXml, "utf-8").toString("base64");

      // Payload
      const payload = {
        "xdpTemplate": process.env.xdpTemplateLCCalculation,
        "xmlData": xmlBase64,
        "formType": "print",
        "formLocale": "en_US",
        "taggedPdf": 1,
        "embedFont": 0,
        "changeNotAllowed": false,
        "printNotAllowed": false
      };

      // POST request
      const sURL = "/v1/adsRender/pdf";
      const response = await executeHttpRequest(remoteDestination, {
        method: "POST",
        url: sURL,
        headers: { "Content-Type": "application/json" },
        data: payload
      });

      const documentsData = response.data;
      console.log("File Data", documentsData);

      return documentsData.fileContent;
    } catch (err) {
      console.error("Error while calling Adobe Form service:", err);
      return req.error(500, "Failed to generate Adobe form");
    }
  });



  /**
   * Generate Next Sequence for Cost Estimate Number
   * @param {Entity} prPackageSVLHeaderT 
   * @returns Next Sequence for Cost Estimate Number
   */
  async function generateNextSequence(LCSequence) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const quarter = Math.ceil(month / 3); // 1-4
    const quarterStr = quarter.toString().padStart(2, "0"); // e.g. 03
    const quarterYear = `${quarterStr}${year}`; // e.g. "032025"

    // Check sequence table
    let seq = await SELECT.one.from(LCSequence).where({ quarterYear });
    let nextNumber = 1;

    if (seq) {
      nextNumber = seq.lastNumber + 1;
      await UPDATE(LCSequence)
        .set({ lastNumber: nextNumber })
        .where({ quarterYear });
    } else {
      await INSERT.into(LCSequence).entries({
        quarterYear,
        lastNumber: nextNumber,
      });
    }

    // Build custom ID
    const sequenceStr = nextNumber.toString().padStart(3, "0"); // 001, 002, etc.
    return `LC${quarterStr}${year}${sequenceStr}`;
  }
};