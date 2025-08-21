module.exports = function () {

    /**
     * Modify request to generate Cost Estimate Number before creating Cost Estimate
     */
    this.before("CREATE", "LocalContentHeader_T", async (req) => {
      const { LCSequence } = this.entities;
      const sNextSequence = await generateNextSequence(LCSequence);
      req.data.ID = sNextSequence;
     // return req;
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