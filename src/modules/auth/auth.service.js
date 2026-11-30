import {
    cacheKeys,
    cacheService,
    createTokens,
    emailEvents,
    EmailEventsEnum,
    exceptions,
    genderEnum,
    myCompare,
    myHash,
    ProviderEnum
} from "../../common/index.js";

import { HashEnum } from "../../common/security/hash.js";
import { encryption } from "../../common/security/encrypt.js";
import { mydecrypt } from "../../common/security/encrypt.js";
import configService from "../../config/config.service.js";
import ur from "../../DB/repo/user.repo.js";
import { OAuth2Client } from "google-auth-library";

const client = new OAuth2Client(configService.GOOGLE_CLIENT_ID);

// ---------- Helpers ----------
const getUserData = (user) => {
    const result = user.toObject ? user.toObject() : { ...user };

    delete result.password;

    if (result.phone) {
        result.phone = mydecrypt(result.phone);
    }

    return result;
};

const generateOtp = () =>
    Math.trunc(Math.random() * 10000).toString().padStart(4, "0");

const forgetPasswordKey = (userId) => `forget-password::${userId}`;
const otpCooldownKey = (userId) => `otp-cooldown::${userId}`;

// ---------- Signup ----------
export const signup = async (data) => {
    const exists = await ur.findOne({
        filter: { email: data.email },
        projection: { email: 1 }
    });

    if (exists) throw new exceptions.ConflictException("user already exists");

    const { confirmPassword, ...userData } = data;

    userData.password = await myHash({
        plainText: userData.password,
        lib: HashEnum.argon
    });

    if (userData.phone) userData.phone = encryption(userData.phone);

    if (typeof userData.gender === "string") {
        const gender = genderEnum[userData.gender.toLowerCase()];

        if (gender === undefined) {
            throw new exceptions.BadRequestException("invalid gender");
        }

        userData.gender = gender;
    }

    const user = await ur.create({ data: userData });

    const otp = generateOtp();
console.log("Signup OTP:", otp);
    await cacheService.set({
        key: cacheKeys.userOtpKey({ userId: user._id.toString() }),
        value: otp,
        ttl: 600
    });

    emailEvents.emit(EmailEventsEnum.signup, {
        receivers: { to: user.email },
        otp
    });

    return getUserData(user);
};

// ---------- Login ----------
export const login = async ({ email, password }) => {
    const user = await ur.findOne({
        filter: { email },
        projection: {
            email: 1,
            password: 1,
            role: 1,
            confirmEmail: 1,
            phone: 1,
            userName: 1
        },
        options: { lean: true }
    });

    if (!user) throw new exceptions.NotFoundException("user not found");

   // if (!user.confirmEmail) {
      //  throw new exceptions.ForbiddenException("user not confirmed");
   // }

    const matchPassword = await myCompare({
        plainText: password,
        encrypted: user.password,
        lib: HashEnum.argon
    });

    if (!matchPassword) throw new exceptions.NotFoundException("user not found");

    return await createTokens({
        options: {
            subject: user.id || user._id.toString(),
            issuer: "ali",
            audience: [user.role]
        },
        role: user.role
    });
};

// ---------- Google Login ----------
export const loginWithGmail = async (data) => {
    let ticket;

    try {
        ticket = await client.verifyIdToken({
            idToken: data.idToken,
            audience: configService.GOOGLE_CLIENT_ID
        });
    } catch {
        throw new exceptions.UnauthorizedException("Invalid Google ID token");
    }

    const payload = ticket.getPayload();

    if (
        !payload?.sub ||
        !payload.email ||
        payload.email_verified !== true
    ) {
        throw new exceptions.UnauthorizedException("this email is not verified");
    }

    const email = payload.email.trim().toLowerCase();

    let user = await ur.findOne({
        filter: { email }
    });

    let status = 200;

    if (!user) {
        user = await ur.create({
            data: {
                email,
                image: payload.picture,
                userName: payload.name,
                googleId: payload.sub,
                provider: ProviderEnum.google,
                confirmEmail: new Date()
            }
        });

        status = 201;
    }

    return {
        tokens: await createTokens({
            options: {
                subject: user.id || user._id.toString(),
                issuer: "ali",
                audience: [user.role]
            },
            role: user.role
        }),
        status
    };
};

// ---------- Rotate Token ----------
export const rotateToken = async (user, payload) => {
    const accessIAT = payload.iat * 1000;
    const accessExpIn = configService.JWT_ACCESS_EXP * 1000;
    const accessExpAt = accessIAT + accessExpIn;

    if (Date.now() < accessExpAt) {
        throw new exceptions.ConflictException("access token still valid");
    }

    const tokens = await createTokens({
        options: {
            subject: user.id || user._id.toString(),
            issuer: "ali",
            audience: [user.role]
        },
        role: user.role
    });

    return tokens;
};

// ---------- Logout ----------
export const logout = async (payload) => {
    const { exp, jti, sub } = payload;

    const nowInSec = Math.ceil(Date.now() / 1000);
    const ttl = exp - nowInSec;

    if (ttl > 0) {
        await cacheService.set({
            key: cacheKeys.userRevokeKey({ userId: sub, jti }),
            value: jti,
            ttl
        });
    }

    return { ...payload, nowInSec, ttl };
};

// ---------- Confirm Email ----------
export const confirmEmail = async ({ email, otp }) => {
    const user = await ur.findOne({ filter: { email } });

    if (!user) throw new exceptions.NotFoundException("user not found");

    if (user.confirmEmail) {
        throw new exceptions.ConflictException("email already confirmed");
    }

    const key = cacheKeys.userOtpKey({ userId: user._id.toString() });
    const storedOtp = await cacheService.get(key);

    if (!storedOtp || String(otp) !== String(storedOtp)) {
        throw new exceptions.BadRequestException("wrong or expired otp");
    }

    user.confirmEmail = new Date();
    await user.save();

    await cacheService.del([key]);
};

// ---------- Resend OTP ----------
export const resendOtp = async ({ email }) => {
    const user = await ur.findOne({ filter: { email } });

    if (!user) throw new exceptions.NotFoundException("user not found");

    if (user.confirmEmail) {
        throw new exceptions.ConflictException("email already confirmed");
    }

    const userId = user._id.toString();

    // cooldown 60s between requests
    if (await cacheService.get(otpCooldownKey(userId))) {
        throw new exceptions.BadRequestException("please wait before requesting another otp");
    }

    const otp = generateOtp();
console.log("Resend OTP:", otp);
    await cacheService.set({
        key: cacheKeys.userOtpKey({ userId }),
        value: otp,
        ttl: 600
    });

    await cacheService.set({ key: otpCooldownKey(userId), value: "1", ttl: 60 });

    emailEvents.emit(EmailEventsEnum.signup, {
        receivers: { to: user.email },
        otp
    });

    return { message: "otp sent" };
};

// ---------- Forget Password ----------
export const forgetPassword = async ({ email }) => {
    const user = await ur.findOne({ filter: { email } });

    const message = "if the email exists, an otp was sent";

    if (!user) return { message };

    const otp = generateOtp();

console.log("Forget Password OTP:", otp);

    await cacheService.set({
        key: forgetPasswordKey(user._id.toString()),
        value: otp,
        ttl: 600
    });

    emailEvents.emit(EmailEventsEnum.signup, {
        receivers: { to: user.email },
        otp
    });

    return { message };
};

// ---------- Reset Password ----------
export const resetPassword = async ({ email, otp, password }) => {
    const user = await ur.findOne({ filter: { email } });

    if (!user) throw new exceptions.NotFoundException("user not found");

    const key = forgetPasswordKey(user._id.toString());
    const storedOtp = await cacheService.get(key);

    if (!storedOtp || String(otp) !== String(storedOtp)) {
        throw new exceptions.BadRequestException("wrong or expired otp");
    }

    user.password = await myHash({
        plainText: password,
        lib: HashEnum.argon
    });

    await user.save();
    await cacheService.del([key]);

    return { message: "password updated" };
};