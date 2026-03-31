
const cds = require('@sap/cds');
const { LCSequence } = cds.entities('kpo.lc.report');
const { getDestination } = require("@sap-cloud-sdk/connectivity");
const { executeHttpRequest } = require("@sap-cloud-sdk/http-client");
const cloudSDK = require("@sap-cloud-sdk/core");
const axios = require("axios");
const { json } = require('express');

module.exports = async srv => {
  let securityScope = {
    "Read": false,
    "Update": false,
    "Workflow": false,
    "Create": false
  };

  srv.on("securityAction", async function (req) {
    // securityScope.Read = req.user.is("Read");
    // securityScope.Update = req.user.is("Update");
    // securityScope.Workflow = req.user.is("Workflow");
    // securityScope.Create = req.user.is("Create");

    console.log("Security Roles", JSON.stringify(securityScope))

    return JSON.stringify(securityScope);
  });

  // srv.on("READ", "LocalContentHeader_T", async (req) => {
  //   let userEmail = req.user?.id;
  //   if (!userEmail || userEmail === "anonymous") {
  //     userEmail = null;
  //   }
  //   console.log("User Email:", userEmail);

  //   // Authorization check
  //   const canCreate = req.user.is("Create");

  //   if (!canCreate) {

  //     req.query.where({
  //       supplierEmail: userEmail
  //     });

  //   }

  //   return await cds.run(req.query);
  // });


  function escapeXml(value) {
    if (typeof value !== "string") return value;
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }


  /**
   * Modify request to generate Cost Estimate Number before creating Cost Estimate
   */
  srv.before("CREATE", "LocalContentHeader_T", async (req) => {
    const sNextSequence = await generateNextSequence(LCSequence);
    req.data.ID = sNextSequence;
    req.data.status_ID = '1';

    // return req;
  });
  srv.after("CREATE", "LocalContentHeader_T", async (req) => {
    let lcID = req.ID;
    let contractNumber = req.contractNumber;
    let email = req.supplierEmail;
    sendMailToSupplier(lcID, contractNumber, email)
  });
  srv.after("UPDATE", "LocalContentHeader_T", async function (data, req) {
    const lcID = data.ID;
    const db = srv.transaction(req);
    const attachments = await db
      .read("LocalContentAttachment_T")
      .where({ Parentkey_ID: lcID });
    console.log("Attachments found:", attachments);
    if (data.status_ID == "4" && attachments.length > 0) {
      await deleteOpenTextFolder(lcID)
      // Delete all attachments
      await db.delete("LocalContentAttachment_T")
        .where({ Parentkey_ID: lcID });

      console.log("All attachments deleted for:", lcID);

    }
  });

  async function deleteOpenTextFolder(lcID) {
    const destination = await cloudSDK.getDestination("CPI_IFLOW_DEST");
    let requestConfig = await cloudSDK.buildHttpRequest(destination);

    requestConfig.method = "get";
    requestConfig.url = "/http/https_main_opentext";
    requestConfig.headers["Content-Type"] = "application/json";

    const oPayload = {
      operation: "D",
      folderId: process.env.OpenTextFolderID,
      newFolder: "X",
      folderName: lcID
    };

    console.log("Delete OpenText Payload:", JSON.stringify(oPayload));
    requestConfig.data = JSON.stringify(oPayload);

    try {
      console.log("Calling CPI...");
      const response = await axios.request(requestConfig);

      console.log("Delete OpenText Response:", response.data);

    } catch (error) {
      console.error("Error deleting OpenText folder:", error.message);
      req.error(500, "Error deleting OpenText folder from CPI");
    }
  }



  async function sendMailToSupplier(lcID, contractNumber, email) {
    let sSubject = `Prepare Local Content Report for LC ID: ${lcID}`;
    let sTemplate = "LCSupplier"
    const envSupplierEmails = process.env.LC_Supplier_Emails;
    if (envSupplierEmails) {
      email = envSupplierEmails
    }
    const oPayload = {
      to: email,
      subject: sSubject,
      templetType: sTemplate,
      contractNumber: contractNumber,
      LCID: lcID,
      appURL: `${process.env.LCRBaseURL}${lcID}`
    };

    const destination = await cds.connect.to("EMAIL_SEND_DEST");
    if (!destination) {
      throw new Error("Destination service not found.");
    }

    const sURL = "/odata/v4/emailutilityservice/sendmailForEsign";
    try {
      const result = await destination.send(
        "POST",
        sURL,
        JSON.stringify(oPayload),
        {
          "Content-Type": "application/json",
        }
      );
      return result;
    } catch (error) {
      console.error("Error while sending Message", error.message);
    }
  }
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
            <contractorName>${escapeXml(emp.contractorName || "")}</contractorName>
            <totalEmployees>${escapeXml(emp.totalEmployees?.toString() || "")}</totalEmployees>
            <rokCitizenEmployees>${escapeXml(emp.rokCitizenEmployees?.toString() || "")}</rokCitizenEmployees>
            <foreignEmployees>${escapeXml(emp.foreignEmployees?.toString() || "")}</foreignEmployees>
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
   <ID>${escapeXml(header.ID || "")}</ID>
   <contractNumber>${escapeXml(header.contractNumber || "")}</contractNumber>
   <contractDescription>${escapeXml(header.contractDescription || "")}</contractDescription>
   <supplierName>${escapeXml(header.supplierName || "")}</supplierName>
   <reportingPeriod>${escapeXml(header.reportingPeriod || "")}</reportingPeriod>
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
      console.log("Payload", payload)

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
            <companyName>${escapeXml(emp.companyName || "")}</companyName>
            <totalPayrollPercent>${escapeXml(emp.totalPayrollPercent || "")}</totalPayrollPercent>
            <kazakhCitizenPayrollPercent>${escapeXml(emp.kazakhCitizenPayrollPercent || "")}</kazakhCitizenPayrollPercent>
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
   <ID>${escapeXml(header.ID || "")}</ID>
   <contractNumber>${escapeXml(header.contractNumber || "")}</contractNumber>
   <contractDescription>${escapeXml(header.contractDescription || "")}</contractDescription>
   <supplierName>${escapeXml(header.supplierName || "")}</supplierName>
   <reportingPeriod>${escapeXml(header.reportingPeriod || "")}</reportingPeriod>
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
            <contractorName>${escapeXml(emp.contractorName || "")}</contractorName>
<totalEmployees>${escapeXml(emp.totalEmployees || "")}</totalEmployees>
<rokCitizenEmployeesWKO>${escapeXml(emp.rokCitizenEmployeesWKO || "")}</rokCitizenEmployeesWKO>
<foreignEmployeesWKO>${escapeXml(emp.foreignEmployeesWKO || "")}</foreignEmployeesWKO>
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
   <ID>${escapeXml(header.ID || "")}</ID>
   <contractNumber>${escapeXml(header.contractNumber || "")}</contractNumber>
   <contractDescription>${escapeXml(header.contractDescription || "")}</contractDescription>
   <supplierName>${escapeXml(header.supplierName || "")}</supplierName>
   <reportingPeriod>${escapeXml(header.reportingPeriod || "")}</reportingPeriod>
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
            <purchaseCode>${escapeXml(emp.purchaseCode || "")}</purchaseCode>
<purchaseMethod>${escapeXml(emp.purchaseMethod || "")}</purchaseMethod>
<contractNumber>${escapeXml(emp.contractNumber || "")}</contractNumber>
<contractSubject>${escapeXml(emp.contractSubject || "")}</contractSubject>
<contractAwardDate>${escapeXml(emp.contractAwardDate || "")}</contractAwardDate>
<contractExpiryDate>${escapeXml(emp.contractExpiryDate || "")}</contractExpiryDate>
<totalContractValue>${escapeXml(emp.totalContractValue || "")}</totalContractValue>
<supplierEntityForm>${escapeXml(emp.supplierEntityForm || "")}</supplierEntityForm>
<countryOfResidency>${escapeXml(emp.countryOfResidency || "")}</countryOfResidency>
<supplierName>${escapeXml(emp.supplierName || "")}</supplierName>
<supplierBIN_IIN>${escapeXml(emp.supplierBIN_IIN || "")}</supplierBIN_IIN>
<supplierAddress>${escapeXml(emp.supplierAddress || "")}</supplierAddress>
<gwsCode>${escapeXml(emp.gwsCode || "")}</gwsCode>
<gwsDescription>${escapeXml(emp.gwsDescription || "")}</gwsDescription>
<unitMeasureCode>${escapeXml(emp.unitMeasureCode || "")}</unitMeasureCode>
<procurementScopeVolume>${escapeXml(emp.procurementScopeVolume || "")}</procurementScopeVolume>
<actualProcurementAmount>${escapeXml(emp.actualProcurementAmount || "")}</actualProcurementAmount>
<stateRegActNumber>${escapeXml(emp.stateRegActNumber || "")}</stateRegActNumber>
<localManufacturerBIN_IIN>${escapeXml(emp.localManufacturerBIN_IIN || "")}</localManufacturerBIN_IIN>
<ctKzCertificateNo>${escapeXml(emp.ctKzCertificateNo || "")}</ctKzCertificateNo>
<ctKzCertificateDate>${escapeXml(emp.ctKzCertificateDate || "")}</ctKzCertificateDate>
<localContentGoods>${escapeXml(emp.localContentGoods || "")}</localContentGoods>
<localContentServices>${escapeXml(emp.localContentServices || "")}</localContentServices>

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
   <ID>${escapeXml(header.ID || "")}</ID>
   <contractNumber>${escapeXml(header.contractNumber || "")}</contractNumber>
   <contractDescription>${escapeXml(header.contractDescription || "")}</contractDescription>
   <supplierName>${escapeXml(header.supplierName || "")}</supplierName>
   <reportingPeriod>${escapeXml(`${header.reportingQuarter}-${header.reportingYear}`)}</reportingPeriod>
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
            <contractName>${escapeXml(emp.contractName || "")}</contractName>
<goodsWorksServiceName>${escapeXml(emp.goodsWorksServiceName || "")}</goodsWorksServiceName>
<unit>${escapeXml(emp.unit || "")}</unit>
<purchaseVolumePhysical>${escapeXml(emp.purchaseVolumePhysical || "")}</purchaseVolumePhysical>
<actualPurchaseValue>${escapeXml(emp.actualPurchaseValue || "")}</actualPurchaseValue>
<mi>${escapeXml(emp.mi || "")}</mi>
<rj>${escapeXml(emp.rj || "")}</rj>
<localContentValue>${escapeXml(emp.localContentValue || "")}</localContentValue>
<localContentValue>${escapeXml(emp.localContentValue || "")}</localContentValue>
<manufacturerName>${escapeXml(emp.manufacturerName || "")}</manufacturerName>
<manufacturerBIN_IIN>${escapeXml(emp.manufacturerBIN_IIN || "")}</manufacturerBIN_IIN>
<stKzCertificateNo>${escapeXml(emp.stKzCertificateNo || "")}</stKzCertificateNo>
<stKzCertificateDate>${escapeXml(emp.stKzCertificateDate || "")}</stKzCertificateDate>
<gwsCodeSkp>${escapeXml(emp.gwsCodeSkp || "")}</gwsCodeSkp>
<manufacturerRegion>${escapeXml(emp.manufacturerRegion || "")}</manufacturerRegion>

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
   <ID>${escapeXml(header.ID || "")}</ID>
   <contractNumber>${escapeXml(header.contractNumber || "")}</contractNumber>
   <contractDescription>${escapeXml(header.contractDescription || "")}</contractDescription>
   <supplierName>${escapeXml(header.supplierName || "")}</supplierName>
   <reportingPeriod>${escapeXml(header.reportingPeriod || "")}</reportingPeriod>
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
  srv.on("TriggerWorkflow", async (req) => {
    let { localContentID } = req.data;
    let { LocalContentHeader_T } = srv.entities;

    const localContentHeaderData = await cds.run(
      SELECT.one.from(LocalContentHeader_T).where({ ID: localContentID })
    );
    // Read from environment variables
    const envApproverEmails = process.env.LC_APPROVER_EMAILS;
    const envSectionHeadEmails = process.env.LC_SECTION_HEAD_EMAILS;

    let sApproverEmails = "";
    let sLCSectionHeadEmails = "";

    // Approvers
    if (envApproverEmails) {
      sApproverEmails = envApproverEmails
    } else {
      const aApproverEmails = await getLCApprovers();
      sApproverEmails = aApproverEmails
        .split('\n')
        .map(email => email.trim())
        .filter(email => email)
        .join(', ');
    }

    // Section Heads
    if (envSectionHeadEmails) {
      sLCSectionHeadEmails = envSectionHeadEmails
    } else {
      const aLCSectionHeadEmails = await getLCSectionHead();
      sLCSectionHeadEmails = aLCSectionHeadEmails
        .split('\n')
        .map(email => email.trim())
        .filter(email => email)
        .join(', ');
    }
    // await SendEmalToSectionHead(localContentHeaderData.supplierName, sLCSectionHeadEmails, localContentHeaderData.ID)
    try {
      const oPayload = {
        "definitionId": process.env.LCRApprovalContext,
        "context": {
          "supplierName": localContentHeaderData.supplierName,
          "contractNumber": localContentHeaderData.contractNumber,
          "reportingPeriod": localContentHeaderData.reportingPeriod || "",
          "approverEmail": sApproverEmails,
          "lcSectionHead": sLCSectionHeadEmails,
          "localContentId": localContentHeaderData.ID,
          "appUrl": `${process.env.LCRBaseURL}${localContentHeaderData.ID}`
        }
      };

      console.log('Workflow Payload:', JSON.stringify(oPayload));
      const destination = await cds.connect.to('Workflow_Trigger_Dest_IFlow');
      if (!destination) {
        throw new Error('Destination service not found.');
      }

      const sURL = "/workflow/rest/v1/workflow-instances";
      const result = await destination.send('POST', sURL, JSON.stringify(oPayload), {
        "Content-Type": "application/json"
      });

      return result;
    } catch (err) {
      console.error("Error while calling workflow service:", err);
      return req.error(500, "Failed to get workflow destination");
    }
  });

  async function getLCApprovers(req) {
    try {
      let destination = await cloudSDK.getDestination("CPI_IFLOW_DEST");
      let requestConfig = await cloudSDK.buildHttpRequest(destination);

      requestConfig.method = "get";
      requestConfig.url = "http/get_email_with_groupName";
      requestConfig.headers["Content-Type"] = "application/json";
      requestConfig.data = JSON.stringify({
        Group_name: "LC_REPORT_APPROVER"
      });

      console.log("Calling CPI for CDSR...");
      let response = await axios.request(requestConfig);
      console.log("CDSR Response:", JSON.stringify(response.data));

      return response.data || "";

    } catch (error) {
      console.error("Error fetching CDSR:", error.message);
      req.error(500, "Error fetching CDSR");
    }
  }
  async function getLCSectionHead(req) {
    try {
      let destination = await cloudSDK.getDestination("CPI_IFLOW_DEST");
      let requestConfig = await cloudSDK.buildHttpRequest(destination);

      requestConfig.method = "get";
      requestConfig.url = "http/get_email_with_groupName";
      requestConfig.headers["Content-Type"] = "application/json";
      requestConfig.data = JSON.stringify({
        Group_name: "LC_SECTION_HEAD"
      });

      console.log("Calling CPI for CDSR...");
      let response = await axios.request(requestConfig);
      console.log("CDSR Response:", JSON.stringify(response.data));

      return response.data || "";

    } catch (error) {
      console.error("Error fetching CDSR:", error.message);
      req.error(500, "Error fetching CDSR");
    }
  }
  async function SendEmalToSectionHead(supName, email, lcId) {
    let sSubject = `LC Report from the Supplier ${supName} (ID: ${lcId}) received for review`;
    let sTemplate = "LCSectionHead"
    const oPayload = {
      to: "LCReport@kpo.kz",
      subject: sSubject,
      templetType: sTemplate,
      supplier: supName,
      LCID: lcId,
      appURL: `${process.env.LCRBaseURL}${lcId}`
    };

    const destination = await cds.connect.to("EMAIL_SEND_DEST");
    if (!destination) {
      throw new Error("Destination service not found.");
    }

    const sURL = "/odata/v4/emailutilityservice/sendmailForEsign";
    try {
      const result = await destination.send(
        "POST",
        sURL,
        JSON.stringify(oPayload),
        {
          "Content-Type": "application/json",
        }
      );
      return result;
    } catch (error) {
      console.error("Error while sending Message", error.message);
    }
  }

  srv.on('CREATE', 'OpenTextDocumentSet', async (req) => {
    let destination = await cloudSDK.getDestination("CPI_IFLOW_DEST");

    let requestConfig = await cloudSDK.buildHttpRequest(destination);
    requestConfig.method = "get";
    requestConfig.url = "/http/https_main_opentext";
    requestConfig.headers["Content-Type"] = "application/json";

    const oPayload = {

      "operation": req.data.operation,
      "folderId": process.env.OpenTextFolderID,
      "fileName": req.data.fileName,
      "newFolder": "X",
      "folderName": req.data.folderName,
      "version": req.data.version,
      "content": req.data.content
    };
    console.log("payload is " + JSON.stringify(oPayload));
    requestConfig.data = JSON.stringify(oPayload);

    console.log(`axios is ready now hitting call`);
    try {
      let response = await axios.request(requestConfig).catch((error) => {
        return req.error({ code: 500, message: error.message });
      });
      console.log(JSON.stringify(response.data))
      console.log("Call was success");
      const res = {
        folderName: req.data.folderName,
        fileName: req.data.fileName,

      };
      if (response.data.content) {
        res.content = response.data.content;
      }
      return res

    } catch (error) {
      console.error('Error while receving response from OT', error.message);
      req.error(500, 'Error while receving response from OT');
    }

  });

  srv.on("getManualTriggerData", async (req) => {
    let sQuarter = req.data.quarter;
    let sYear = req.data.year;
    let destination = await cloudSDK.getDestination("CPI_IFLOW_DEST");
    let requestConfig = await cloudSDK.buildHttpRequest(destination);
    requestConfig.method = "get";
    requestConfig.url = "/http/local_contents";
    requestConfig.headers["Content-Type"] = "application/json";

    const oPayload = {
      "quarter": sQuarter,
      "year": sYear
    };
    console.log("payload is " + JSON.stringify(oPayload));
    requestConfig.data = JSON.stringify(oPayload);

    console.log(`axios is ready now hitting call`);
    try {
      let response = await axios.request(requestConfig).catch((error) => {
        return req.error({ code: 500, message: error.message });
      });
      console.log(JSON.stringify(response.data))
      console.log("Call was success");
      let data = JSON.stringify(response.data)
      return data

    } catch (error) {
      console.error('Error while receving response from OT', error.message);
      req.error(500, 'Error while receving response from OT');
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