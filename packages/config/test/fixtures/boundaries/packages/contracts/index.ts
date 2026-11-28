import { readFileSync } from 'node:fs';
import lodash from 'lodash';
import zod from 'zod';

import { other } from '../other/index';

export const contract = { readFileSync, lodash, zod, other };
