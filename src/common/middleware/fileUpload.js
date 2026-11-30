
import multer from "multer";
import fs from "node:fs";
import path from "node:path";

const uploadPath = "./uploads";

// Create uploads folder if it doesn't exist
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}

// Storage configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadPath);
    },

    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

// Multer instance
const upload = multer({
    storage
});

// ProcessFiles middleware
export const ProcessFiles = ({
    mode = "single",
    fields = [],
    maxCount = 1,
} = {}) => {
    switch (mode) {

        // Upload one file
        case "single":
            return upload.single(fields[0]?.name || "file");

        // Upload multiple files with the same field name
        case "array":
            return upload.array(fields[0]?.name || "file", maxCount);

        // Upload multiple files from different fields
        case "fields":
            return upload.fields(fields);

        // Text fields only, no files
        case "none":
            return upload.none();

        default:
            throw new Error(`Invalid upload mode: ${mode}`);
    }
};
