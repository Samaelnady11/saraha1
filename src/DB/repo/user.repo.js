import { UserModel } from "../model/user.model.js";
import baseRepo from "./base.repo.js";   // اسم ملف الـ base repo اللي بعتّه، عدّله لو مختلف

const userRepo = baseRepo(UserModel);

// اتركنا findById القديمة زي ما هي عشان أي كود بيستخدمها ما يتكسرش
const findById = async ({ id, projection = {} }) => {
    return await UserModel.findById(id).select(projection);
};

export default {
    ...userRepo,
    findById
};